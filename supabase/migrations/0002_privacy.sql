-- 0002: Row-level security. A signed-in person sees and changes only rows of salons they are a member of.

create schema if not exists private;
grant usage on schema private to authenticated;

-- security definer: reads account_members without going through its own policy (avoids a loop).
create function private.is_member(target_account uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.account_members m
    where m.account_id = target_account and m.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_member(uuid) from public, anon;
grant execute on function private.is_member(uuid) to authenticated;

alter table public.accounts enable row level security;
alter table public.account_members enable row level security;
alter table public.branches enable row level security;
alter table public.services enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_history enable row level security;

-- Visitors who are not signed in get nothing at all.
revoke all on public.accounts, public.account_members, public.branches, public.services,
  public.customers, public.bookings, public.booking_history from anon, authenticated;
-- The server's secret key (service_role) keeps full access; it never reaches the browser.
grant all on public.accounts, public.account_members, public.branches, public.services,
  public.customers, public.bookings, public.booking_history to service_role;

-- Salons are created by a safe sign-up action in Step 2, not directly.
grant select, update (name) on public.accounts to authenticated;
create policy accounts_select on public.accounts for select to authenticated
  using (private.is_member(id));
create policy accounts_update on public.accounts for update to authenticated
  using (private.is_member(id)) with check (private.is_member(id));

-- Members are added only by the server (Step 2), never by the browser.
grant select on public.account_members to authenticated;
create policy members_select on public.account_members for select to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.branches, public.services, public.customers to authenticated;
create policy branches_all on public.branches for all to authenticated
  using (private.is_member(account_id)) with check (private.is_member(account_id));
create policy services_all on public.services for all to authenticated
  using (private.is_member(account_id)) with check (private.is_member(account_id));
create policy customers_all on public.customers for all to authenticated
  using (private.is_member(account_id)) with check (private.is_member(account_id));

-- Bookings are cancelled, never deleted, so history is kept.
grant select, insert, update on public.bookings to authenticated;
create policy bookings_select on public.bookings for select to authenticated
  using (private.is_member(account_id));
create policy bookings_insert on public.bookings for insert to authenticated
  with check (private.is_member(account_id));
create policy bookings_update on public.bookings for update to authenticated
  using (private.is_member(account_id)) with check (private.is_member(account_id));

-- History is read-only for people; only the database writes it.
grant select on public.booking_history to authenticated;
create policy history_select on public.booking_history for select to authenticated
  using (private.is_member(account_id));

create function private.touch_booking()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger bookings_touch before update on public.bookings
  for each row execute function private.touch_booking();

-- security definer: writes history even though people cannot insert into it.
create function private.log_booking_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT'
     or new.starts_at is distinct from old.starts_at
     or new.ends_at is distinct from old.ends_at
     or new.status is distinct from old.status then
    insert into public.booking_history
      (account_id, booking_id, changed_by, old_starts_at, new_starts_at, old_ends_at, new_ends_at, old_status, new_status)
    values
      (new.account_id, new.id, auth.uid(), old.starts_at, new.starts_at, old.ends_at, new.ends_at, old.status, new.status);
  end if;
  return null;
end;
$$;
revoke all on function private.log_booking_change() from public, anon, authenticated;
create trigger bookings_history after insert or update on public.bookings
  for each row execute function private.log_booking_change();
