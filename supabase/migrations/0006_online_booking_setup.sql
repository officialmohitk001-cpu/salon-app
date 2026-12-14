-- 0006: Groundwork for online booking: public link name, opening hours, customer email,
-- booking source and a "pending" status (waiting for the customer's email confirmation).

-- Public link name, e.g. "glow-salon-3fa2c1". Set by the database; the short id part keeps it unique.
create function private.make_slug(salon_name text, salon_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(left(trim(both '-' from regexp_replace(lower(salon_name), '[^a-z0-9]+', '-', 'g')), 50), ''), 'salon')
    || '-' || left(replace(salon_id::text, '-', ''), 6);
$$;

alter table public.accounts add column slug text;
update public.accounts set slug = private.make_slug(name, id);
alter table public.accounts
  alter column slug set not null,
  add constraint accounts_slug_key unique (slug),
  add constraint accounts_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60);

create function private.set_slug()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.slug := coalesce(new.slug, private.make_slug(new.name, new.id));
  return new;
end;
$$;
create trigger accounts_slug before insert on public.accounts
  for each row execute function private.set_slug();

-- Opening hours: one row per open weekday (0 = Sunday ... 6 = Saturday). No row means closed.
create table public.branch_hours (
  account_id uuid not null references public.accounts (id) on delete cascade,
  branch_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null,
  check (closes > opens),
  primary key (branch_id, weekday),
  foreign key (account_id, branch_id) references public.branches (account_id, id) on delete cascade
);

alter table public.branch_hours enable row level security;
revoke all on public.branch_hours from anon, authenticated;
grant all on public.branch_hours to service_role;
grant select, insert, update, delete on public.branch_hours to authenticated;
create policy branch_hours_all on public.branch_hours for all to authenticated
  using (private.is_member(account_id)) with check (private.is_member(account_id));

-- Customer email (online bookings are confirmed by email).
alter table public.customers
  add column email text check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(email) <= 254);

-- Who made the booking, and the new "pending" status.
alter table public.bookings
  add column source text not null default 'owner' check (source in ('owner', 'online')),
  drop constraint bookings_status_check,
  add constraint bookings_status_check check (status in ('pending', 'booked', 'cancelled', 'done', 'no_show'));
