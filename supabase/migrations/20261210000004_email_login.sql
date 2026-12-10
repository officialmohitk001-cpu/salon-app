-- Login moves from mobile OTP to email. Mobile stays as a contact number.
alter table public.staff
  add column email text check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+$'), -- empty = cannot log in
  alter column mobile drop not null; -- owners sign up with an email and add their mobile later
-- Unique per salon only, like mobile: a wider rule would tell one salon who works at another.
create unique index staff_email_active on public.staff (salon_id, email) where active;
create index on public.staff (email) where user_id is null;
grant insert (email), update (email) on public.staff to authenticated;

-- Owners cannot lock themselves out. A changed email or a deactivated person must accept a new invite.
create or replace function private.guard_staff() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.user_id = auth.uid() and (new.email, new.role, new.active) is distinct from (old.email, old.role, old.active) then
    raise exception 'cannot_change_self' using errcode = 'P0001';
  end if;
  if new.email is distinct from old.email or not new.active then
    new.user_id := null;
  end if;
  return new;
end $$;

-- Salons that added the caller's confirmed email and are waiting for a yes.
create or replace function public.my_invites() returns table (id uuid, salon_name text, role text)
language sql stable security definer set search_path = '' as $$
  select s.id, salon.name, s.role
  from public.staff s
  join public.salons salon on salon.id = s.salon_id
  join auth.users u on u.id = (select auth.uid()) and u.email_confirmed_at is not null
  where s.email = lower(u.email) and s.active and s.user_id is null
    and private.my_salon_id() is null
$$;

-- Same as before, except that the owner is identified by a confirmed email.
create or replace function public.save_salon(
  p_name text, p_owner_name text, p_address text, p_state_code text,
  p_tax_mode text, p_gstin text, p_prices_include_tax boolean, p_invoice_prefix text,
  p_opens_at time, p_closes_at time, p_weekly_offs smallint[]
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_salon uuid := private.my_salon_id();
  v_email text;
begin
  if v_salon is null then
    select lower(email) into v_email from auth.users where id = auth.uid() and email_confirmed_at is not null;
    if v_email is null then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    insert into public.salons (name, state_code, tax_mode, gstin, prices_include_tax, invoice_prefix)
    values (p_name, p_state_code, p_tax_mode, p_gstin, p_prices_include_tax, p_invoice_prefix)
    returning id into v_salon;
    insert into public.locations (salon_id, address, opens_at, closes_at, weekly_offs)
    values (v_salon, p_address, p_opens_at, p_closes_at, p_weekly_offs);
    insert into public.staff (salon_id, user_id, name, email, role)
    values (v_salon, auth.uid(), p_owner_name, v_email, 'owner');
  elsif private.my_role() = 'owner' then
    update public.salons
    set name = p_name, state_code = p_state_code, tax_mode = p_tax_mode, gstin = p_gstin,
        prices_include_tax = p_prices_include_tax, invoice_prefix = p_invoice_prefix
    where id = v_salon;
    update public.locations
    set address = p_address, opens_at = p_opens_at, closes_at = p_closes_at, weekly_offs = p_weekly_offs
    where salon_id = v_salon;
  else
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return v_salon;
end $$;

-- Same as before, plus the email.
drop function public.save_staff(uuid, text, text, text, boolean, integer, jsonb);
create function public.save_staff(
  p_id uuid, p_name text, p_email text, p_mobile text, p_role text, p_active boolean, p_commission_bps integer, p_hours jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare
  v_salon uuid := private.my_salon_id();
  v_id uuid := p_id;
begin
  if private.my_role() is distinct from 'owner' then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_id is null then
    insert into public.staff (salon_id, name, email, mobile, role, active)
    values (v_salon, p_name, p_email, p_mobile, p_role, p_active) returning id into v_id;
  else
    update public.staff set name = p_name, email = p_email, mobile = p_mobile, role = p_role, active = p_active
    where id = v_id;
    if not found then
      raise exception 'not_found' using errcode = 'P0002';
    end if;
  end if;
  insert into public.staff_commissions (salon_id, staff_id, commission_bps)
  values (v_salon, v_id, p_commission_bps)
  on conflict (staff_id) do update set commission_bps = excluded.commission_bps;
  delete from public.staff_hours where staff_id = v_id;
  insert into public.staff_hours (salon_id, staff_id, weekday, starts_at, ends_at)
  select v_salon, v_id, h.weekday, h.starts_at, h.ends_at
  from jsonb_to_recordset(p_hours) as h (weekday smallint, starts_at time, ends_at time);
  return v_id;
end $$;
revoke execute on function public.save_staff from public, anon;
grant execute on function public.save_staff to authenticated;
