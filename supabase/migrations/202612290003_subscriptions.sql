-- ============================================================================
-- iziFACTURE — Abonnements (jour, semaine, mois), en plus des packs de crédits
--
-- Pendant un abonnement, émettre une facture ne débite aucun crédit. Le solde
-- de crédits est conservé. Payé d'avance, sans renouvellement automatique :
-- racheter avant la fin prolonge la date de fin.
-- ============================================================================

alter table public.company_credits
  add column if not exists subscription_until timestamptz;

-- Un achat donne soit des crédits, soit des jours d'abonnement.
alter table public.credit_purchases
  add column if not exists subscription_days integer;
alter table public.credit_purchases
  drop constraint if exists credit_purchases_credits_check;
alter table public.credit_purchases
  add constraint credit_purchases_credits_check check (
    (subscription_days is null and credits > 0)
    or (subscription_days is not null and subscription_days > 0 and credits = 0)
  );

alter table public.credit_transactions
  drop constraint if exists credit_transactions_kind_check;
alter table public.credit_transactions
  add constraint credit_transactions_kind_check
  check (kind in ('welcome', 'invoice', 'purchase', 'subscription'));

-- ---------------------------------------------------------------------------
-- Débit à l'émission : gratuit pendant un abonnement
-- ---------------------------------------------------------------------------
create or replace function private.charge_invoice_credits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cost constant integer := 3;
  v_charged integer;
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

  -- Le verrou évite de décider sur un solde ou un abonnement en cours de modification.
  select case when c.subscription_until > now() then 0 else v_cost end
  into v_charged
  from public.company_credits c
  where c.company_id = new.company_id
  for update;

  update public.company_credits
  set balance = balance - v_charged, updated_at = now()
  where company_id = new.company_id and balance >= v_charged
  returning balance into v_balance;

  if not found then
    raise exception 'INSUFFICIENT_CREDITS';
  end if;

  insert into public.credit_transactions (company_id, kind, amount, balance_after, invoice_id)
  values (new.company_id, 'invoice', -v_charged, v_balance, new.id);

  return null;
end;
$$;
revoke all on function private.charge_invoice_credits() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Validation d'un achat : crédits ou jours d'abonnement, une seule fois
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
  v_extension interval;
  v_balance integer;
begin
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

  -- Null pour un pack de crédits : la date de fin n'est alors pas modifiée.
  v_extension := make_interval(days => v_purchase.subscription_days);

  insert into public.company_credits as cc (company_id, balance, subscription_until)
  values (v_purchase.company_id, v_purchase.credits, now() + v_extension)
  on conflict (company_id) do update
    set balance = cc.balance + excluded.balance,
        subscription_until = coalesce(
          greatest(now(), coalesce(cc.subscription_until, now())) + v_extension,
          cc.subscription_until
        ),
        updated_at = now()
  returning cc.balance into v_balance;

  insert into public.credit_transactions (company_id, kind, amount, balance_after, purchase_id)
  values (
    v_purchase.company_id,
    case when v_purchase.subscription_days is null then 'purchase' else 'subscription' end,
    v_purchase.credits,
    v_balance,
    v_purchase.id
  );

  return 'completed';
end;
$$;
revoke all on function public.complete_credit_purchase(uuid, text) from public, anon, authenticated;
grant execute on function public.complete_credit_purchase(uuid, text) to service_role;
