-- Keeps the double-booking rule in step with the appointment's status.
create function private.item_follows_appointment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.blocks_calendar := (
    select status not in ('cancelled', 'no_show') from public.appointments where id = new.appointment_id
  );
  return new;
end $$;
create trigger item_follows_appointment before insert or update on public.appointment_items
  for each row execute function private.item_follows_appointment();

create function private.status_updates_items() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- The trigger above recalculates blocks_calendar for each row touched here.
  update public.appointment_items set blocks_calendar = blocks_calendar where appointment_id = new.id;
  return null;
end $$;
create trigger status_updates_items after update of status on public.appointments
  for each row when (old.status is distinct from new.status) execute function private.status_updates_items();

-- Owners cannot lock themselves out. A changed number or a deactivated person must accept a new invite.
create function private.guard_staff() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.user_id = auth.uid() and (new.mobile, new.role, new.active) is distinct from (old.mobile, old.role, old.active) then
    raise exception 'cannot_change_self' using errcode = 'P0001';
  end if;
  if new.mobile <> old.mobile or not new.active then
    new.user_id := null;
  end if;
  return new;
end $$;
create trigger guard_staff before update on public.staff for each row execute function private.guard_staff();

revoke execute on all functions in schema private from public;

-- Salons that added the caller's verified mobile number and are waiting for a yes.
create function public.my_invites() returns table (id uuid, salon_name text, role text)
language sql stable security definer set search_path = '' as $$
  select s.id, salon.name, s.role
  from public.staff s
  join public.salons salon on salon.id = s.salon_id
  join auth.users u on u.id = (select auth.uid()) and u.phone_confirmed_at is not null
  where s.mobile = '+' || u.phone and s.active and s.user_id is null
    and private.my_salon_id() is null
$$;

-- Links the caller to a salon. Only the person themselves can do this, never the salon.
create function public.accept_invite(p_staff_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.staff set user_id = auth.uid()
  where id = p_staff_id and id in (select i.id from public.my_invites() i);
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end $$;

-- Creates the caller's salon, or updates it if they already own one.
create function public.save_salon(
  p_name text, p_owner_name text, p_address text, p_state_code text,
  p_tax_mode text, p_gstin text, p_prices_include_tax boolean, p_invoice_prefix text,
  p_opens_at time, p_closes_at time, p_weekly_offs smallint[]
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_salon uuid := private.my_salon_id();
  v_phone text;
begin
  if v_salon is null then
    select '+' || phone into v_phone from auth.users where id = auth.uid() and phone_confirmed_at is not null;
    if v_phone is null then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    insert into public.salons (name, state_code, tax_mode, gstin, prices_include_tax, invoice_prefix)
    values (p_name, p_state_code, p_tax_mode, p_gstin, p_prices_include_tax, p_invoice_prefix)
    returning id into v_salon;
    insert into public.locations (salon_id, address, opens_at, closes_at, weekly_offs)
    values (v_salon, p_address, p_opens_at, p_closes_at, p_weekly_offs);
    insert into public.staff (salon_id, user_id, name, mobile, role)
    values (v_salon, auth.uid(), p_owner_name, v_phone, 'owner');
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

-- Saves a staff member, their commission and weekly hours together (all or nothing).
-- Runs with the caller's own permissions, so the owner-only rules still apply.
create function public.save_staff(
  p_id uuid, p_name text, p_mobile text, p_role text, p_active boolean, p_commission_bps integer, p_hours jsonb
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
    insert into public.staff (salon_id, name, mobile, role, active)
    values (v_salon, p_name, p_mobile, p_role, p_active) returning id into v_id;
  else
    update public.staff set name = p_name, mobile = p_mobile, role = p_role, active = p_active where id = v_id;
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

revoke execute on all functions in schema public from public, anon;
grant execute on function public.my_invites, public.accept_invite, public.save_salon, public.save_staff to authenticated;
