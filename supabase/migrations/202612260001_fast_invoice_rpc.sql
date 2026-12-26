-- ============================================================================
-- iziFACTURE — Migration 0004: RPCs atomiques 1-aller-retour pour factures
-- ============================================================================

create or replace function public.create_invoice_with_items(
  p_company_id uuid,
  p_client_id uuid,
  p_status text,
  p_is_delivered boolean,
  p_issue_date date,
  p_due_date date,
  p_tax_rate numeric,
  p_discount_type text,
  p_discount_value numeric,
  p_subtotal bigint,
  p_discount_total bigint,
  p_tax_amount bigint,
  p_total bigint,
  p_notes text,
  p_items jsonb,
  p_deposit_amount bigint default 0,
  p_deposit_method text default null,
  p_deposit_note text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_now timestamptz := now();
  v_company public.companies%rowtype;
  v_client public.clients%rowtype;
  v_number text;
  v_year integer;
  v_invoice_id uuid;
  v_invoice public.invoices%rowtype;
  v_items_json jsonb;
  v_payments_json jsonb;
  v_item record;
  v_norm text;
  v_desc text;
begin
  select * into v_company from public.companies where id = p_company_id;
  if not found then raise exception 'Entreprise introuvable ou accès refusé.'; end if;

  select * into v_client from public.clients where id = p_client_id and company_id = p_company_id;
  if not found then raise exception 'Client introuvable.'; end if;

  v_year := extract(year from p_issue_date)::integer;
  v_number := public.next_invoice_number(p_company_id, v_year);

  insert into public.invoices (
    company_id, client_id, number, status, is_delivered, delivered_at,
    issue_date, due_date, currency, tax_rate, discount_type, discount_value,
    subtotal, discount_total, tax_amount, total, amount_paid, notes,
    client_snapshot, company_snapshot, sent_at, created_by
  )
  values (
    p_company_id, v_client.id, v_number, p_status, p_is_delivered,
    case when p_is_delivered then v_now else null end,
    p_issue_date, p_due_date, v_company.currency, p_tax_rate, p_discount_type, p_discount_value,
    p_subtotal, p_discount_total, p_tax_amount, p_total, 0,
    nullif(trim(coalesce(p_notes, '')), ''),
    jsonb_build_object('name', v_client.name, 'email', v_client.email, 'phone', v_client.phone, 'address', v_client.address, 'contactName', v_client.contact_name, 'type', v_client.type),
    jsonb_build_object('name', v_company.name, 'legalForm', v_company.legal_form, 'email', v_company.email, 'phone', v_company.phone, 'address', v_company.address, 'city', v_company.city, 'country', v_company.country, 'taxIdLabel', v_company.tax_id_label, 'taxId', v_company.tax_id, 'rccm', v_company.rccm),
    case when p_status <> 'draft' then v_now else null end,
    v_user_id
  )
  returning id into v_invoice_id;

  insert into public.invoice_items (company_id, invoice_id, position, description, quantity, unit_price, line_total)
  select p_company_id, v_invoice_id, (elem.ord - 1)::integer, trim(elem.val ->> 'description'),
         (elem.val ->> 'quantity')::numeric(12,3), (elem.val ->> 'unitPrice')::bigint, (elem.val ->> 'lineTotal')::bigint
  from jsonb_array_elements(p_items) with ordinality as elem(val, ord);

  if coalesce(p_deposit_amount, 0) > 0 and p_status <> 'draft' and p_deposit_method is not null then
    insert into public.payments (company_id, invoice_id, amount, method, paid_on, note, created_by)
    values (p_company_id, v_invoice_id, p_deposit_amount, p_deposit_method, p_issue_date, nullif(trim(coalesce(p_deposit_note, '')), ''), v_user_id);
  end if;

  for v_item in
    select trim(elem.val ->> 'description') as description,
           trim(coalesce(elem.val ->> 'normalizedDescription', '')) as normalized_description,
           greatest(0, coalesce((elem.val ->> 'unitPrice')::bigint, 0)) as unit_price
    from jsonb_array_elements(p_items) as elem(val)
  loop
    v_desc := v_item.description;
    v_norm := v_item.normalized_description;
    if char_length(v_desc) >= 2 and char_length(v_norm) >= 2 then
      insert into public.products (company_id, description, normalized_description, unit_price, unit, usage_count, last_used_at)
      values (p_company_id, v_desc, v_norm, v_item.unit_price, 'Unité', 1, v_now)
      on conflict (company_id, normalized_description) where archived_at is null
      do update set
        description = excluded.description,
        unit_price = case when excluded.unit_price > 0 then excluded.unit_price else public.products.unit_price end,
        usage_count = public.products.usage_count + 1,
        last_used_at = v_now;
    end if;
  end loop;

  insert into public.activity_log (company_id, invoice_id, actor_id, action, metadata)
  values (p_company_id, v_invoice_id, v_user_id, case when p_status = 'draft' then 'invoice_draft_created' else 'invoice_created' end, jsonb_build_object('number', v_number, 'total', p_total));

  select * into v_invoice from public.invoices where id = v_invoice_id;
  select coalesce(jsonb_agg(to_jsonb(ii) order by ii.position asc), '[]'::jsonb) into v_items_json from public.invoice_items ii where ii.invoice_id = v_invoice_id;
  select coalesce(jsonb_agg(to_jsonb(pay) order by pay.paid_on asc), '[]'::jsonb) into v_payments_json from public.payments pay where pay.invoice_id = v_invoice_id;

  return jsonb_build_object('invoice', to_jsonb(v_invoice), 'items', v_items_json, 'payments', v_payments_json);
end;
$$;

create or replace function public.update_invoice_with_items(
  p_company_id uuid, p_invoice_id uuid, p_client_id uuid, p_status text, p_is_delivered boolean,
  p_issue_date date, p_due_date date, p_tax_rate numeric, p_discount_type text, p_discount_value numeric,
  p_subtotal bigint, p_discount_total bigint, p_tax_amount bigint, p_total bigint, p_notes text, p_items jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_existing public.invoices%rowtype;
  v_client public.clients%rowtype;
  v_final_status text;
  v_invoice public.invoices%rowtype;
  v_items_json jsonb;
  v_payments_json jsonb;
  v_item record;
  v_norm text;
  v_desc text;
begin
  select * into v_existing from public.invoices where id = p_invoice_id and company_id = p_company_id;
  if not found then raise exception 'Facture introuvable.'; end if;

  select * into v_client from public.clients where id = p_client_id and company_id = p_company_id;
  if not found then raise exception 'Client introuvable.'; end if;

  v_final_status := case
    when p_status not in ('draft', 'cancelled') and p_total > 0 and v_existing.amount_paid >= p_total then 'paid'
    else p_status
  end;

  update public.invoices
  set client_id = v_client.id, status = v_final_status, is_delivered = p_is_delivered,
      delivered_at = case when p_is_delivered then coalesce(v_existing.delivered_at, v_now) else null end,
      issue_date = p_issue_date, due_date = p_due_date, tax_rate = p_tax_rate,
      discount_type = p_discount_type, discount_value = p_discount_value,
      subtotal = p_subtotal, discount_total = p_discount_total, tax_amount = p_tax_amount, total = p_total,
      notes = nullif(trim(coalesce(p_notes, '')), ''),
      client_snapshot = jsonb_build_object('name', v_client.name, 'email', v_client.email, 'phone', v_client.phone, 'address', v_client.address, 'contactName', v_client.contact_name, 'type', v_client.type),
      sent_at = case when v_final_status <> 'draft' then coalesce(v_existing.sent_at, v_now) else null end
  where id = p_invoice_id and company_id = p_company_id;

  delete from public.invoice_items where invoice_id = p_invoice_id and company_id = p_company_id;

  insert into public.invoice_items (company_id, invoice_id, position, description, quantity, unit_price, line_total)
  select p_company_id, p_invoice_id, (elem.ord - 1)::integer, trim(elem.val ->> 'description'),
         (elem.val ->> 'quantity')::numeric(12,3), (elem.val ->> 'unitPrice')::bigint, (elem.val ->> 'lineTotal')::bigint
  from jsonb_array_elements(p_items) with ordinality as elem(val, ord);

  for v_item in
    select trim(elem.val ->> 'description') as description,
           trim(coalesce(elem.val ->> 'normalizedDescription', '')) as normalized_description,
           greatest(0, coalesce((elem.val ->> 'unitPrice')::bigint, 0)) as unit_price
    from jsonb_array_elements(p_items) as elem(val)
  loop
    v_desc := v_item.description;
    v_norm := v_item.normalized_description;
    if char_length(v_desc) >= 2 and char_length(v_norm) >= 2 then
      insert into public.products (company_id, description, normalized_description, unit_price, unit, usage_count, last_used_at)
      values (p_company_id, v_desc, v_norm, v_item.unit_price, 'Unité', 1, v_now)
      on conflict (company_id, normalized_description) where archived_at is null
      do update set
        description = excluded.description,
        unit_price = case when excluded.unit_price > 0 then excluded.unit_price else public.products.unit_price end,
        usage_count = public.products.usage_count + 1,
        last_used_at = v_now;
    end if;
  end loop;

  select * into v_invoice from public.invoices where id = p_invoice_id;
  select coalesce(jsonb_agg(to_jsonb(ii) order by ii.position asc), '[]'::jsonb) into v_items_json from public.invoice_items ii where ii.invoice_id = p_invoice_id;
  select coalesce(jsonb_agg(to_jsonb(pay) order by pay.paid_on asc), '[]'::jsonb) into v_payments_json from public.payments pay where pay.invoice_id = p_invoice_id;

  return jsonb_build_object('invoice', to_jsonb(v_invoice), 'items', v_items_json, 'payments', v_payments_json);
end;
$$;

revoke all on function public.create_invoice_with_items(uuid, uuid, text, boolean, date, date, numeric, text, numeric, bigint, bigint, bigint, bigint, text, jsonb, bigint, text, text) from public, anon;
grant execute on function public.create_invoice_with_items(uuid, uuid, text, boolean, date, date, numeric, text, numeric, bigint, bigint, bigint, bigint, text, jsonb, bigint, text, text) to authenticated;

revoke all on function public.update_invoice_with_items(uuid, uuid, uuid, text, boolean, date, date, numeric, text, numeric, bigint, bigint, bigint, bigint, text, jsonb) from public, anon;
grant execute on function public.update_invoice_with_items(uuid, uuid, uuid, text, boolean, date, date, numeric, text, numeric, bigint, bigint, bigint, bigint, text, jsonb) to authenticated;
