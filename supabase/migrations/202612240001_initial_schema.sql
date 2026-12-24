-- ============================================================================
-- iziFACTURE — Migration 0001: Schéma Postgres, fonctions, triggers et index
-- ============================================================================

create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Mon Entreprise' check (char_length(trim(name)) >= 1),
  legal_form text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  city text not null default '',
  country text not null default 'Sénégal',
  currency text not null default 'XOF' check (char_length(currency) = 3),
  tax_id_label text not null default 'NINEA',
  tax_id text not null default '',
  rccm text not null default '',
  logo_path text,
  invoice_prefix text not null default 'FAC' check (char_length(trim(invoice_prefix)) between 1 and 8),
  default_tax_rate numeric(5,2) not null default 18 check (default_tax_rate between 0 and 100),
  default_payment_terms_days integer not null default 15 check (default_payment_terms_days between 0 and 365),
  wave_number text not null default '',
  orange_money_number text not null default '',
  free_money_number text not null default '',
  bank_details text not null default '',
  default_notes text not null default 'Paiement accepté via Wave, Orange Money ou virement bancaire.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.company_members (
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (company_id, user_id)
);

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  type text not null default 'individual' check (type in ('individual', 'company')),
  name text not null check (char_length(trim(name)) >= 1),
  contact_name text,
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  city text not null default '',
  country text not null default '',
  tax_id text not null default '',
  notes text not null default '',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  description text not null check (char_length(trim(description)) >= 1),
  normalized_description text not null check (char_length(trim(normalized_description)) >= 1),
  unit_price bigint not null default 0 check (unit_price >= 0),
  unit text not null default 'Unité',
  usage_count integer not null default 0 check (usage_count >= 0),
  last_used_at timestamptz not null default now(),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  number text not null check (char_length(trim(number)) >= 1),
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'overdue', 'cancelled')),
  is_delivered boolean not null default false,
  delivered_at timestamptz,
  issue_date date not null,
  due_date date not null,
  currency text not null default 'XOF' check (char_length(currency) = 3),
  tax_rate numeric(5,2) not null default 18 check (tax_rate between 0 and 100),
  discount_type text not null default 'none' check (discount_type in ('none', 'percent', 'fixed')),
  discount_value numeric(14,2) not null default 0 check (discount_value >= 0),
  subtotal bigint not null default 0 check (subtotal >= 0),
  discount_total bigint not null default 0 check (discount_total >= 0),
  tax_amount bigint not null default 0 check (tax_amount >= 0),
  total bigint not null default 0 check (total >= 0),
  amount_paid bigint not null default 0 check (amount_paid >= 0),
  notes text,
  cancel_reason text,
  client_snapshot jsonb not null default '{}'::jsonb,
  company_snapshot jsonb not null default '{}'::jsonb,
  public_token uuid not null default gen_random_uuid(),
  sent_at timestamptz,
  paid_at timestamptz,
  cancelled_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_due_after_issue check (due_date >= issue_date),
  constraint invoices_discount_percent_bound check (discount_type <> 'percent' or discount_value <= 100)
);

create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  position integer not null default 0 check (position >= 0),
  description text not null check (char_length(trim(description)) >= 1),
  quantity numeric(12,3) not null check (quantity > 0),
  unit_price bigint not null check (unit_price >= 0),
  line_total bigint not null default 0 check (line_total >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount bigint not null check (amount > 0),
  method text not null check (method in ('Wave', 'Orange Money', 'Free Money', 'Espèces', 'Virement bancaire', 'Chèque')),
  paid_on date not null default current_date,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.invoice_sequences (
  company_id uuid not null references public.companies(id) on delete cascade,
  year integer not null check (year between 2000 and 2100),
  last_number integer not null default 0 check (last_number >= 0),
  primary key (company_id, year)
);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists company_members_user_company_idx
  on public.company_members (user_id, company_id);
create index if not exists clients_company_active_name_idx
  on public.clients (company_id, name) where archived_at is null;
create index if not exists clients_company_created_idx
  on public.clients (company_id, created_at desc, id desc) where archived_at is null;
create index if not exists clients_name_trgm_idx
  on public.clients using gin (name extensions.gin_trgm_ops) where archived_at is null;
create unique index if not exists products_company_norm_desc_uidx
  on public.products (company_id, normalized_description) where archived_at is null;
create index if not exists products_company_last_used_idx
  on public.products (company_id, last_used_at desc) where archived_at is null;
create unique index if not exists invoices_company_number_uidx
  on public.invoices (company_id, number);
create unique index if not exists invoices_public_token_uidx
  on public.invoices (public_token);
create index if not exists invoices_company_created_id_idx
  on public.invoices (company_id, created_at desc, id desc);
create index if not exists invoices_company_status_due_idx
  on public.invoices (company_id, status, due_date);
create index if not exists invoices_company_client_idx
  on public.invoices (company_id, client_id);
create index if not exists invoices_company_open_due_idx
  on public.invoices (company_id, due_date)
  include (total, amount_paid, status, is_delivered)
  where status in ('sent', 'overdue') and amount_paid < total;
create index if not exists invoice_items_invoice_pos_idx
  on public.invoice_items (invoice_id, position);
create index if not exists invoice_items_company_idx
  on public.invoice_items (company_id);
create index if not exists payments_invoice_paid_on_idx
  on public.payments (invoice_id, paid_on desc, created_at desc);
create index if not exists payments_company_paid_on_idx
  on public.payments (company_id, paid_on desc);
create index if not exists activity_log_company_created_idx
  on public.activity_log (company_id, created_at desc);
create index if not exists activity_log_invoice_idx
  on public.activity_log (invoice_id);
create index if not exists invoices_client_id_idx
  on public.invoices (client_id) where client_id is not null;
create index if not exists invoices_created_by_idx
  on public.invoices (created_by) where created_by is not null;
create index if not exists payments_created_by_idx
  on public.payments (created_by) where created_by is not null;
create index if not exists activity_log_actor_id_idx
  on public.activity_log (actor_id) where actor_id is not null;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
drop trigger if exists companies_set_updated_at on public.companies;
create trigger companies_set_updated_at before update on public.companies for each row execute function private.set_updated_at();
drop trigger if exists clients_set_updated_at on public.clients;
create trigger clients_set_updated_at before update on public.clients for each row execute function private.set_updated_at();
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products for each row execute function private.set_updated_at();
drop trigger if exists invoices_set_updated_at on public.invoices;
create trigger invoices_set_updated_at before update on public.invoices for each row execute function private.set_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_company_name text;
  v_company_id uuid;
begin
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Utilisateur'
  );
  v_company_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'company_name'), ''),
    v_full_name || ' — Entreprise'
  );

  insert into public.profiles (id, full_name)
  values (new.id, v_full_name)
  on conflict (id) do update set full_name = excluded.full_name;

  if not exists (
    select 1 from public.company_members cm where cm.user_id = new.id
  ) then
    insert into public.companies (name, email)
    values (v_company_name, coalesce(new.email, ''))
    returning id into v_company_id;

    insert into public.company_members (company_id, user_id, role)
    values (v_company_id, new.id, 'owner');
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.sync_invoice_payment_totals()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_invoice_id uuid;
  v_sum bigint;
  v_total bigint;
  v_status text;
begin
  v_invoice_id := coalesce(new.invoice_id, old.invoice_id);

  select coalesce(sum(amount), 0)
  into v_sum
  from public.payments
  where invoice_id = v_invoice_id;

  select total, status
  into v_total, v_status
  from public.invoices
  where id = v_invoice_id;

  if not found then
    return coalesce(new, old);
  end if;

  update public.invoices
  set
    amount_paid = v_sum,
    status = case
      when v_status = 'cancelled' then 'cancelled'
      when v_total > 0 and v_sum >= v_total then 'paid'
      when v_status = 'paid' and v_sum < v_total then 'sent'
      else v_status
    end,
    paid_at = case
      when v_total > 0 and v_sum >= v_total then coalesce(paid_at, now())
      else null
    end
  where id = v_invoice_id;

  return coalesce(new, old);
end;
$$;

drop trigger if exists payments_sync_invoice_totals on public.payments;
create trigger payments_sync_invoice_totals
  after insert or update or delete on public.payments
  for each row execute function private.sync_invoice_payment_totals();

create or replace function public.next_invoice_number(
  p_company_id uuid,
  p_year integer default extract(year from current_date)::integer
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_prefix text;
  v_next integer;
begin
  select upper(coalesce(nullif(trim(invoice_prefix), ''), 'FAC'))
  into v_prefix
  from public.companies
  where id = p_company_id;

  if v_prefix is null then
    raise exception 'Entreprise introuvable ou accès refusé.';
  end if;

  insert into public.invoice_sequences (company_id, year, last_number)
  values (p_company_id, p_year, 1)
  on conflict (company_id, year)
  do update set last_number = public.invoice_sequences.last_number + 1
  returning last_number into v_next;

  return v_prefix || '-' || p_year::text || '-' || lpad(v_next::text, 4, '0');
end;
$$;

create or replace function public.dashboard_stats(p_company_id uuid)
returns table (
  total_collected bigint,
  pending_amount bigint,
  overdue_amount bigint,
  draft_count bigint,
  invoices_count bigint,
  clients_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with inv as (
    select
      status,
      total,
      amount_paid,
      greatest(0, total - amount_paid) as remaining,
      due_date,
      is_delivered
    from public.invoices
    where company_id = p_company_id
  )
  select
    coalesce(sum(
      case
        when status = 'paid' then case when amount_paid > 0 then amount_paid else total end
        else amount_paid
      end
    ) filter (where status not in ('draft', 'cancelled')), 0)::bigint as total_collected,
    coalesce(sum(remaining) filter (
      where status not in ('draft', 'cancelled', 'paid')
        and remaining > 0
        and not (status = 'overdue' or (status = 'sent' and not is_delivered and due_date < current_date))
    ), 0)::bigint as pending_amount,
    coalesce(sum(remaining) filter (
      where status not in ('draft', 'cancelled', 'paid')
        and remaining > 0
        and (status = 'overdue' or (status = 'sent' and not is_delivered and due_date < current_date))
    ), 0)::bigint as overdue_amount,
    count(*) filter (where status = 'draft')::bigint as draft_count,
    count(*)::bigint as invoices_count,
    (
      select count(*)::bigint
      from public.clients c
      where c.company_id = p_company_id and c.archived_at is null
    ) as clients_count
  from inv;
$$;
