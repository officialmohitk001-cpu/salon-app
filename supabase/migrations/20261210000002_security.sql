-- Who can see and change what. Nothing is allowed unless it is listed here.
-- Phase 1 opens writes only for salon setup; later phases open the rest together with their screens.

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- "security definer" lets these read staff without triggering the staff rules themselves.
create function private.my_salon_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select salon_id from public.staff where user_id = (select auth.uid()) and active
$$;

create function private.my_staff_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.staff where user_id = (select auth.uid()) and active
$$;

create function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.staff where user_id = (select auth.uid()) and active
$$;

create function private.is_my_appointment(p_appointment_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.appointment_items
    where appointment_id = p_appointment_id and staff_id = private.my_staff_id()
  )
$$;

create function private.is_my_client(p_client_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.appointments a
    join public.appointment_items i on i.appointment_id = a.id
    where a.client_id = p_client_id and i.staff_id = private.my_staff_id()
  )
$$;

revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- Start from zero: visitors who are not logged in get nothing, now and for tables added later.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;

  -- The menu: everyone in the salon can read it.
  foreach t in array array['locations', 'services', 'products', 'packages'] loop
    execute format(
      'create policy "salon members read" on public.%I for select to authenticated
       using (salon_id = (select private.my_salon_id()))', t);
  end loop;

  -- Front-desk data: owner and receptionist only.
  foreach t in array array[
    'client_packages', 'invoices', 'invoice_lines', 'payments', 'credit_notes', 'messages', 'ai_actions'
  ] loop
    execute format(
      'create policy "front desk reads" on public.%I for select to authenticated
       using (salon_id = (select private.my_salon_id())
              and (select private.my_role()) in (''owner'', ''receptionist''))', t);
  end loop;

  foreach t in array array['invoice_counters', 'audit_log'] loop
    execute format(
      'create policy "owner reads" on public.%I for select to authenticated
       using (salon_id = (select private.my_salon_id()) and (select private.my_role()) = ''owner'')', t);
  end loop;

  -- Stylists see only rows about themselves.
  foreach t in array array['staff_hours', 'staff_leave', 'appointment_items'] loop
    execute format(
      'create policy "front desk reads all, stylist reads own" on public.%I for select to authenticated
       using (salon_id = (select private.my_salon_id())
              and ((select private.my_role()) in (''owner'', ''receptionist'')
                   or staff_id = (select private.my_staff_id())))', t);
  end loop;

  -- Salon setup: only the owner changes these.
  foreach t in array array['services', 'staff', 'staff_hours', 'staff_commissions'] loop
    execute format(
      'create policy "owner adds" on public.%I for insert to authenticated
       with check (salon_id = (select private.my_salon_id()) and (select private.my_role()) = ''owner'')', t);
  end loop;
  foreach t in array array['services', 'staff', 'staff_commissions'] loop
    execute format(
      'create policy "owner edits" on public.%I for update to authenticated
       using (salon_id = (select private.my_salon_id()) and (select private.my_role()) = ''owner'')
       with check (salon_id = (select private.my_salon_id()) and (select private.my_role()) = ''owner'')', t);
  end loop;
end $$;

create policy "salon members read" on public.salons for select to authenticated
  using (id = (select private.my_salon_id()));

create policy "front desk reads all, stylist reads own" on public.staff for select to authenticated
  using (salon_id = (select private.my_salon_id())
         and ((select private.my_role()) in ('owner', 'receptionist') or id = (select private.my_staff_id())));

create policy "owner reads all, others read own" on public.staff_commissions for select to authenticated
  using (salon_id = (select private.my_salon_id())
         and ((select private.my_role()) = 'owner' or staff_id = (select private.my_staff_id())));

create policy "front desk reads all, stylist reads own" on public.appointments for select to authenticated
  using (salon_id = (select private.my_salon_id())
         and ((select private.my_role()) in ('owner', 'receptionist') or private.is_my_appointment(id)));

create policy "front desk reads all, stylist reads own" on public.clients for select to authenticated
  using (salon_id = (select private.my_salon_id())
         and ((select private.my_role()) in ('owner', 'receptionist') or private.is_my_client(id)));

create policy "owner removes" on public.staff_hours for delete to authenticated
  using (salon_id = (select private.my_salon_id()) and (select private.my_role()) = 'owner');

grant insert, update on public.services, public.staff_commissions to authenticated;
grant insert, delete on public.staff_hours to authenticated;
-- staff.user_id is left out on purpose: only a verified login may link a person to a salon.
grant insert (salon_id, name, mobile, role, active), update (name, mobile, role, active)
  on public.staff to authenticated;
