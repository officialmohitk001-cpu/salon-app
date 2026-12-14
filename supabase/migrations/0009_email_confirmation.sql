-- 0009: Online requests wait in their own table and keep nothing after 30 minutes.
-- The customer record and the real booking are created only when the customer confirms by email.
-- Also: per-salon caps on waiting requests, and secret confirm links stored only as a scrambled hash.

create extension if not exists pgcrypto with schema extensions;

create table public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  branch_id uuid not null,
  service_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  name text not null check (length(name) between 1 and 100),
  phone text not null,
  email text not null,
  token_hash bytea not null unique,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  foreign key (account_id, branch_id) references public.branches (account_id, id) on delete cascade,
  foreign key (account_id, service_id) references public.services (account_id, id) on delete cascade
);
create index booking_requests_branch_idx on public.booking_requests (branch_id, starts_at);
create index booking_requests_created_idx on public.booking_requests (created_at);

-- Nobody reads this table directly, not even the salon owner: unconfirmed people's details stay private.
alter table public.booking_requests enable row level security;
revoke all on public.booking_requests from anon, authenticated;
grant all on public.booking_requests to service_role;

-- Part B's waiting bookings are replaced by requests; release any left from testing.
update public.bookings set status = 'cancelled' where status = 'pending';

create function private.live_request(created_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select created_at > now() - interval '30 minutes';
$$;

create function private.token_hash(token text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select extensions.digest(token, 'sha256');
$$;

-- Busy times for the public page: confirmed bookings plus requests still waiting.
create or replace function public.busy_times(page_slug text, from_time timestamptz, to_time timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  salon uuid;
  branch uuid;
begin
  if to_time - from_time > interval '16 days' or to_time < from_time then
    raise exception 'window too large' using errcode = 'P0001', hint = 'bad_window';
  end if;
  select id into salon from public.accounts where slug = page_slug;
  branch := private.main_branch(salon);
  return query
    select b.starts_at, b.ends_at from public.bookings b
      where b.branch_id = branch and b.status = 'booked' and b.starts_at < to_time and b.ends_at > from_time
    union all
    select r.starts_at, r.ends_at from public.booking_requests r
      where r.branch_id = branch and private.live_request(r.created_at) and r.starts_at < to_time and r.ends_at > from_time
    order by 1;
end;
$$;

-- For the signed-in owner: times held by waiting requests at their salons. Times only, no names.
create function public.held_times(from_time timestamptz, to_time timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz, branch_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select r.starts_at, r.ends_at, r.branch_id from public.booking_requests r
  where private.is_member(r.account_id) and private.live_request(r.created_at)
    and r.starts_at < to_time and r.ends_at > from_time
  order by r.starts_at;
$$;

drop function public.request_booking(text, uuid, timestamptz, text, text, text);

-- Saves a request and returns a one-time secret for the email link. Every rule is checked here.
create function public.request_booking(
  page_slug text,
  service uuid,
  start_time timestamptz,
  customer_name text,
  customer_phone text,
  customer_email text
)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  salon record;
  branch uuid;
  svc record;
  end_time timestamptz;
  local_start timestamp := start_time at time zone 'Asia/Kolkata';
  local_end timestamp;
  day_hours record;
  secret text;
begin
  -- Forget requests nobody confirmed in time.
  delete from public.booking_requests where not private.live_request(created_at);

  select id, name into salon from public.accounts where slug = page_slug;
  if not found then raise exception 'no salon' using errcode = 'P0001', hint = 'not_found'; end if;
  branch := private.main_branch(salon.id);

  select name, length_minutes into svc from public.services
    where id = service and account_id = salon.id and active;
  if not found then raise exception 'no service' using errcode = 'P0001', hint = 'bad_service'; end if;

  if length(trim(coalesce(customer_name, ''))) not between 1 and 100
     or coalesce(customer_phone, '') !~ '^\+91[6-9][0-9]{9}$'
     or coalesce(customer_email, '') !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(customer_email) > 254 then
    raise exception 'bad details' using errcode = 'P0001', hint = 'bad_details';
  end if;

  end_time := start_time + make_interval(mins => svc.length_minutes);
  local_end := end_time at time zone 'Asia/Kolkata';
  if start_time <= now() or start_time > now() + interval '14 days'
     or extract(minute from local_start)::int % 15 <> 0 or extract(second from local_start) <> 0 then
    raise exception 'bad time' using errcode = 'P0001', hint = 'bad_time';
  end if;

  select opens, closes into day_hours from public.branch_hours
    where branch_id = branch and weekday = extract(dow from local_start)::int;
  if not found or local_start::time < day_hours.opens or local_end::date <> local_start::date
     or local_end::time > day_hours.closes then
    raise exception 'closed' using errcode = 'P0001', hint = 'closed';
  end if;

  perform pg_advisory_xact_lock(hashtext('book:' || branch::text));

  -- Caps a spammer can't dodge by changing phone or email.
  if (select count(*) from public.booking_requests where account_id = salon.id) >= 10
     or (select count(*) from public.booking_requests where account_id = salon.id)
        + (select count(*) from public.bookings where account_id = salon.id and source = 'online' and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'salon busy' using errcode = 'P0001', hint = 'busy';
  end if;

  -- And at most 3 a day per phone or email.
  if (select count(*) from public.booking_requests r
        where r.account_id = salon.id and (r.phone = customer_phone or r.email = lower(customer_email)))
     + (select count(*) from public.bookings b join public.customers c on c.id = b.customer_id
        where b.account_id = salon.id and b.source = 'online' and b.created_at > now() - interval '1 day'
          and (c.phone = customer_phone or lower(c.email) = lower(customer_email))) >= 3 then
    raise exception 'too many' using errcode = 'P0001', hint = 'too_many';
  end if;

  if exists (select 1 from public.bookings b
             where b.branch_id = branch and b.status = 'booked' and b.starts_at < end_time and b.ends_at > start_time)
     or exists (select 1 from public.booking_requests r
             where r.branch_id = branch and r.starts_at < end_time and r.ends_at > start_time) then
    raise exception 'taken' using errcode = 'P0001', hint = 'taken';
  end if;

  secret := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.booking_requests (account_id, branch_id, service_id, starts_at, ends_at, name, phone, email, token_hash)
  values (salon.id, branch, service, start_time, end_time, trim(customer_name), customer_phone, lower(customer_email),
          private.token_hash(secret));

  return json_build_object('token', secret, 'salon', salon.name, 'service', svc.name, 'starts_at', start_time);
end;
$$;

-- What the confirm page shows before the customer taps Confirm. Null if the link is wrong, used or expired.
create function public.request_details(token text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object('salon', a.name, 'service', s.name, 'starts_at', r.starts_at, 'name', r.name)
  from public.booking_requests r
  join public.accounts a on a.id = r.account_id
  join public.services s on s.id = r.service_id
  where r.token_hash = private.token_hash(token) and private.live_request(r.created_at);
$$;

-- Turns a waiting request into a real booking, then forgets the request.
create function public.confirm_booking_request(token text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  req record;
  customer uuid;
  result json;
begin
  select * into req from public.booking_requests where token_hash = private.token_hash(token) for update;
  if not found then raise exception 'invalid' using errcode = 'P0001', hint = 'invalid'; end if;
  if not private.live_request(req.created_at) then
    delete from public.booking_requests where id = req.id;
    raise exception 'expired' using errcode = 'P0001', hint = 'expired';
  end if;

  -- Reuse a customer only when both phone and email match; the email was just proven by this link.
  select id into customer from public.customers
    where account_id = req.account_id and phone = req.phone and lower(email) = req.email and erased_at is null
    limit 1;
  if customer is null then
    insert into public.customers (account_id, name, phone, email, consent_at, consent_purpose)
    values (req.account_id, req.name, req.phone, req.email, now(),
            left('Online booking at ' || (select name from public.accounts where id = req.account_id)
                 || ': name, mobile and email stored to manage bookings', 300))
    returning id into customer;
  else
    update public.customers set consent_at = now() where id = customer;
  end if;

  insert into public.bookings (account_id, branch_id, customer_id, service_id, starts_at, ends_at, status, source)
  values (req.account_id, req.branch_id, customer, req.service_id, req.starts_at, req.ends_at, 'booked', 'online');

  select json_build_object('salon', a.name, 'service', s.name, 'starts_at', req.starts_at) into result
  from public.accounts a, public.services s where a.id = req.account_id and s.id = req.service_id;
  delete from public.booking_requests where id = req.id;
  return result;
end;
$$;

-- Used when the email could not be sent: releases the time straight away.
create function public.withdraw_booking_request(token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.booking_requests where token_hash = private.token_hash(token);
$$;

revoke all on function public.held_times(timestamptz, timestamptz) from public, anon;
grant execute on function public.held_times(timestamptz, timestamptz) to authenticated;
revoke all on function public.request_booking(text, uuid, timestamptz, text, text, text) from public;
revoke all on function public.request_details(text) from public;
revoke all on function public.confirm_booking_request(text) from public;
revoke all on function public.withdraw_booking_request(text) from public;
grant execute on function public.request_booking(text, uuid, timestamptz, text, text, text) to anon, authenticated;
grant execute on function public.request_details(text) to anon, authenticated;
grant execute on function public.confirm_booking_request(text) to anon, authenticated;
grant execute on function public.withdraw_booking_request(text) to anon, authenticated;
