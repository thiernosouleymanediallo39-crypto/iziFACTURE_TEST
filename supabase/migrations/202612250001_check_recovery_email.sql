-- ============================================================================
-- iziFACTURE — Migration 0003: Vérification d'existence de compte avant OTP
-- ============================================================================

create or replace function public.check_recovery_email(p_email text)
returns table (
  account_exists boolean,
  email_confirmed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_clean text;
  v_confirmed timestamptz;
begin
  v_clean := lower(trim(coalesce(p_email, '')));

  if char_length(v_clean) < 5 or char_length(v_clean) > 254 or position('@' in v_clean) < 2 then
    return query select false, false;
    return;
  end if;

  select u.email_confirmed_at
  into v_confirmed
  from auth.users u
  where lower(u.email) = v_clean
    and u.deleted_at is null
  limit 1;

  if not found then
    return query select false, false;
    return;
  end if;

  return query select true, (v_confirmed is not null);
end;
$$;

revoke all on function public.check_recovery_email(text) from public;
grant execute on function public.check_recovery_email(text) to anon, authenticated;
