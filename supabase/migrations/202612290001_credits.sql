-- ============================================================================
-- iziFACTURE — Migration 0006: Système de crédits et achats en ligne
--
-- Règles métier (à garder synchronisées avec lib/credits.ts) :
--   * 15 crédits offerts à chaque entreprise (nouvelles et existantes)
--   * 3 crédits débités quand une facture sort pour la première fois du
--     statut brouillon ; ensuite elle n'est plus jamais redébitée
--
-- Le solde n'est modifiable que par les fonctions ci-dessous (security definer)
-- ou par le service_role : les utilisateurs n'ont qu'un accès en lecture.
-- ============================================================================

create table if not exists public.company_credits (
  company_id uuid primary key references public.companies(id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_purchases (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  pack_id text not null,
  credits integer not null check (credits > 0),
  amount bigint not null check (amount > 0),
  currency text not null default 'XOF' check (char_length(currency) = 3),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  provider_transaction_id text unique,
  failure_reason text,
  -- Dernière vérification auprès de Maketou (limite la fréquence des appels)
  last_checked_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  kind text not null check (kind in ('welcome', 'invoice', 'purchase')),
  amount integer not null,
  balance_after integer not null check (balance_after >= 0),
  invoice_id uuid references public.invoices(id) on delete set null,
  purchase_id uuid references public.credit_purchases(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists credit_purchases_company_created_idx
  on public.credit_purchases (company_id, created_at desc);
create index if not exists credit_purchases_pending_idx
  on public.credit_purchases (last_checked_at nulls first) where status = 'pending';
create index if not exists credit_purchases_created_by_idx
  on public.credit_purchases (created_by) where created_by is not null;
create index if not exists credit_transactions_company_created_idx
  on public.credit_transactions (company_id, created_at desc);
-- Garanties d'unicité : un seul bonus par entreprise, un seul débit par facture,
-- un seul crédit par achat (même si le webhook est rejoué).
create unique index if not exists credit_transactions_welcome_uidx
  on public.credit_transactions (company_id) where kind = 'welcome';
create unique index if not exists credit_transactions_invoice_uidx
  on public.credit_transactions (invoice_id) where invoice_id is not null;
create unique index if not exists credit_transactions_purchase_uidx
  on public.credit_transactions (purchase_id) where purchase_id is not null;

drop trigger if exists credit_purchases_set_updated_at on public.credit_purchases;
create trigger credit_purchases_set_updated_at before update on public.credit_purchases
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Permissions : lecture seule pour les membres de l'entreprise
-- ---------------------------------------------------------------------------
revoke all on table public.company_credits, public.credit_purchases, public.credit_transactions
  from public, anon, authenticated;
grant select on table public.company_credits, public.credit_purchases, public.credit_transactions
  to authenticated;
grant select, insert, update, delete on table
  public.company_credits, public.credit_purchases, public.credit_transactions
  to service_role;

alter table public.company_credits enable row level security;
alter table public.credit_purchases enable row level security;
alter table public.credit_transactions enable row level security;

drop policy if exists company_credits_select_member on public.company_credits;
create policy company_credits_select_member on public.company_credits for select to authenticated
  using (company_id in (select private.user_company_ids()));
drop policy if exists credit_purchases_select_member on public.credit_purchases;
create policy credit_purchases_select_member on public.credit_purchases for select to authenticated
  using (company_id in (select private.user_company_ids()));
drop policy if exists credit_transactions_select_member on public.credit_transactions;
create policy credit_transactions_select_member on public.credit_transactions for select to authenticated
  using (company_id in (select private.user_company_ids()));

-- ---------------------------------------------------------------------------
-- Bonus de bienvenue
-- ---------------------------------------------------------------------------
create or replace function private.grant_welcome_credits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.company_credits (company_id, balance)
  values (new.id, 15)
  on conflict (company_id) do nothing;

  if found then
    insert into public.credit_transactions (company_id, kind, amount, balance_after)
    values (new.id, 'welcome', 15, 15);
  end if;

  return null;
end;
$$;
revoke all on function private.grant_welcome_credits() from public, anon, authenticated;

drop trigger if exists companies_grant_welcome_credits on public.companies;
create trigger companies_grant_welcome_credits
  after insert on public.companies
  for each row execute function private.grant_welcome_credits();

-- Comptes existants
with granted as (
  insert into public.company_credits (company_id, balance)
  select id, 15 from public.companies
  on conflict (company_id) do nothing
  returning company_id
)
insert into public.credit_transactions (company_id, kind, amount, balance_after)
select company_id, 'welcome', 15, 15 from granted;

-- Les factures déjà émises avant les crédits sont marquées comme réglées (débit
-- de 0) : changer leur statut ou les modifier ne coûtera rien.
insert into public.credit_transactions (company_id, kind, amount, balance_after, invoice_id)
select i.company_id, 'invoice', 0, c.balance, i.id
from public.invoices i
join public.company_credits c on c.company_id = i.company_id
where i.status <> 'draft'
on conflict (invoice_id) where invoice_id is not null do nothing;

-- ---------------------------------------------------------------------------
-- Débit à l'émission d'une facture
-- ---------------------------------------------------------------------------
-- Placé dans un trigger (et non dans les Server Actions) car les utilisateurs
-- peuvent écrire dans `invoices` directement via l'API Supabase.
create or replace function private.charge_invoice_credits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cost constant integer := 3;
  v_balance integer;
begin
  if new.status in ('draft', 'cancelled') then
    return null;
  end if;

  if exists (
    select 1 from public.credit_transactions t where t.invoice_id = new.id
  ) then
    return null;
  end if;

  update public.company_credits
  set balance = balance - v_cost, updated_at = now()
  where company_id = new.company_id and balance >= v_cost
  returning balance into v_balance;

  if not found then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  insert into public.credit_transactions (company_id, kind, amount, balance_after, invoice_id)
  values (new.company_id, 'invoice', -v_cost, v_balance, new.id);

  return null;
end;
$$;
revoke all on function private.charge_invoice_credits() from public, anon, authenticated;

drop trigger if exists invoices_charge_credits on public.invoices;
create trigger invoices_charge_credits
  after insert or update of status on public.invoices
  for each row execute function private.charge_invoice_credits();

-- ---------------------------------------------------------------------------
-- Validation d'un achat (service_role uniquement, après vérification
-- du paiement). Retourne : completed | already_completed | not_found
-- ---------------------------------------------------------------------------
create or replace function public.complete_credit_purchase(
  p_purchase_id uuid,
  p_provider_transaction_id text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_purchase public.credit_purchases%rowtype;
  v_balance integer;
begin
  -- Le verrou sérialise la notification et la page de retour s'ils arrivent ensemble.
  select * into v_purchase
  from public.credit_purchases
  where id = p_purchase_id
    and provider_transaction_id = p_provider_transaction_id
  for update;

  if not found then
    return 'not_found';
  end if;
  if v_purchase.status = 'completed' then
    return 'already_completed';
  end if;

  update public.credit_purchases
  set status = 'completed', completed_at = now(), failure_reason = null
  where id = v_purchase.id;

  insert into public.company_credits as cc (company_id, balance)
  values (v_purchase.company_id, v_purchase.credits)
  on conflict (company_id) do update
    set balance = cc.balance + excluded.balance, updated_at = now()
  returning cc.balance into v_balance;

  insert into public.credit_transactions (company_id, kind, amount, balance_after, purchase_id)
  values (v_purchase.company_id, 'purchase', v_purchase.credits, v_balance, v_purchase.id);

  return 'completed';
end;
$$;
revoke all on function public.complete_credit_purchase(uuid, text) from public, anon, authenticated;
grant execute on function public.complete_credit_purchase(uuid, text) to service_role;
