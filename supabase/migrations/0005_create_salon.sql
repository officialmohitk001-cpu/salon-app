-- 0005: Safe "create my salon" action. Creates the salon, its first branch and the owner link in one go.
-- Only for a signed-in person who has no salon yet (one salon per owner in Version 1).

create function public.create_salon(salon_name text, branch_name text, branch_phone text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_account uuid;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- Stops two taps at once from creating two salons.
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if exists (select 1 from public.account_members where user_id = uid) then
    raise exception 'salon already exists' using errcode = 'P0001', hint = 'already_has_salon';
  end if;

  insert into public.accounts (name) values (trim(salon_name)) returning id into new_account;
  insert into public.account_members (account_id, user_id) values (new_account, uid);
  insert into public.branches (account_id, name, phone)
    values (new_account, trim(branch_name), nullif(trim(branch_phone), ''));
  return new_account;
end;
$$;

revoke all on function public.create_salon(text, text, text) from public, anon;
grant execute on function public.create_salon(text, text, text) to authenticated;
