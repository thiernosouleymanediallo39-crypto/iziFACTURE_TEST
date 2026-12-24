-- ============================================================================
-- iziFACTURE — Migration 0002: RLS multi-tenant, permissions et Storage logos
-- ============================================================================

create or replace function private.user_company_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select cm.company_id
  from public.company_members cm
  where cm.user_id = (select auth.uid());
$$;

grant usage on schema private to authenticated;
revoke all on function private.user_company_ids() from public, anon;
grant execute on function private.user_company_ids() to authenticated;
revoke all on function private.handle_new_user() from public, anon, authenticated;
revoke all on function private.set_updated_at() from public, anon;
grant execute on function private.set_updated_at() to authenticated;
revoke all on function private.sync_invoice_payment_totals() from public, anon;
grant execute on function private.sync_invoice_payment_totals() to authenticated;

do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'rls_auto_enable'
  ) then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;

revoke all on function public.next_invoice_number(uuid, integer) from public, anon;
grant execute on function public.next_invoice_number(uuid, integer) to authenticated;
revoke all on function public.dashboard_stats(uuid) from public, anon;
grant execute on function public.dashboard_stats(uuid) to authenticated;

revoke all on table
  public.profiles,
  public.companies,
  public.company_members,
  public.clients,
  public.products,
  public.invoices,
  public.invoice_items,
  public.payments,
  public.invoice_sequences,
  public.activity_log
from anon;

grant select, insert, update on table public.profiles to authenticated;
grant select, update on table public.companies to authenticated;
grant select on table public.company_members to authenticated;
grant select, insert, update, delete on table
  public.clients,
  public.products,
  public.invoices,
  public.invoice_items,
  public.payments,
  public.invoice_sequences,
  public.activity_log
to authenticated;

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.clients enable row level security;
alter table public.products enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
alter table public.invoice_sequences enable row level security;
alter table public.activity_log enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy company_members_select_own on public.company_members for select to authenticated using (user_id = (select auth.uid()));

create policy companies_select_member on public.companies for select to authenticated using (id in (select private.user_company_ids()));
create policy companies_update_member on public.companies for update to authenticated using (id in (select private.user_company_ids())) with check (id in (select private.user_company_ids()));

create policy clients_select_member on public.clients for select to authenticated using (company_id in (select private.user_company_ids()));
create policy clients_insert_member on public.clients for insert to authenticated with check (company_id in (select private.user_company_ids()));
create policy clients_update_member on public.clients for update to authenticated using (company_id in (select private.user_company_ids())) with check (company_id in (select private.user_company_ids()));
create policy clients_delete_member on public.clients for delete to authenticated using (company_id in (select private.user_company_ids()));

create policy products_select_member on public.products for select to authenticated using (company_id in (select private.user_company_ids()));
create policy products_insert_member on public.products for insert to authenticated with check (company_id in (select private.user_company_ids()));
create policy products_update_member on public.products for update to authenticated using (company_id in (select private.user_company_ids())) with check (company_id in (select private.user_company_ids()));
create policy products_delete_member on public.products for delete to authenticated using (company_id in (select private.user_company_ids()));

create policy invoices_select_member on public.invoices for select to authenticated using (company_id in (select private.user_company_ids()));
create policy invoices_insert_member on public.invoices for insert to authenticated with check (company_id in (select private.user_company_ids()));
create policy invoices_update_member on public.invoices for update to authenticated using (company_id in (select private.user_company_ids())) with check (company_id in (select private.user_company_ids()));
create policy invoices_delete_member on public.invoices for delete to authenticated using (company_id in (select private.user_company_ids()));

create policy invoice_items_select_member on public.invoice_items for select to authenticated using (company_id in (select private.user_company_ids()));
create policy invoice_items_insert_member on public.invoice_items for insert to authenticated with check (company_id in (select private.user_company_ids()));
create policy invoice_items_update_member on public.invoice_items for update to authenticated using (company_id in (select private.user_company_ids())) with check (company_id in (select private.user_company_ids()));
create policy invoice_items_delete_member on public.invoice_items for delete to authenticated using (company_id in (select private.user_company_ids()));

create policy payments_select_member on public.payments for select to authenticated using (company_id in (select private.user_company_ids()));
create policy payments_insert_member on public.payments for insert to authenticated with check (company_id in (select private.user_company_ids()));
create policy payments_update_member on public.payments for update to authenticated using (company_id in (select private.user_company_ids())) with check (company_id in (select private.user_company_ids()));
create policy payments_delete_member on public.payments for delete to authenticated using (company_id in (select private.user_company_ids()));

create policy invoice_sequences_select_member on public.invoice_sequences for select to authenticated using (company_id in (select private.user_company_ids()));
create policy invoice_sequences_insert_member on public.invoice_sequences for insert to authenticated with check (company_id in (select private.user_company_ids()));
create policy invoice_sequences_update_member on public.invoice_sequences for update to authenticated using (company_id in (select private.user_company_ids())) with check (company_id in (select private.user_company_ids()));

create policy activity_log_select_member on public.activity_log for select to authenticated using (company_id in (select private.user_company_ids()));
create policy activity_log_insert_member on public.activity_log for insert to authenticated with check (company_id in (select private.user_company_ids()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists logos_public_read on storage.objects;
create policy logos_public_read on storage.objects for select using (bucket_id = 'logos');

drop policy if exists logos_member_insert on storage.objects;
create policy logos_member_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] in (select id::text from private.user_company_ids() as id));

drop policy if exists logos_member_update on storage.objects;
create policy logos_member_update on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] in (select id::text from private.user_company_ids() as id))
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] in (select id::text from private.user_company_ids() as id));

drop policy if exists logos_member_delete on storage.objects;
create policy logos_member_delete on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] in (select id::text from private.user_company_ids() as id));
