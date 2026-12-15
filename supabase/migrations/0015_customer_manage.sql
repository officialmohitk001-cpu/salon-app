-- 0015: Customers can cancel or change their own online booking with the link from their confirmation email.
-- 1) The booking keeps a scrambled copy of that link's secret (moved over from the request on confirm).
-- 2) One shared time check for online requests and customer moves (hours, break, days off, notice, steps, clashes).
-- 3) A booking marked "came" (status 'done') still counts as busy online; it can be marked mid-appointment.
-- 4) Server-only actions: see, cancel, move. Up to 2 hours before; at most 2 moves per booking.

alter table public.bookings
  add column manage_token_hash bytea unique,
  add column customer_moves smallint not null default 0 check (customer_moves between 0 and 2),
  add column cancelled_by_customer boolean not null default false;

-- ---------- Shared time check. Returns a hint ('bad_time', 'too_soon', 'closed', 'taken') or null if the time is fine. ----------
-- Call while holding the branch lock (pg_advisory_xact_lock(hashtext('book:' || branch))), so two people can't take one time.
create function private.online_time_problem(branch uuid, start_time timestamptz, end_time timestamptz, except_booking uuid default null)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  local_start timestamp := start_time at time zone 'Asia/Kolkata';
  local_end timestamp := end_time at time zone 'Asia/Kolkata';
  b record;
  day_hours record;
begin
  if start_time > now() + interval '8 days'
     or extract(minute from local_start)::int % 30 <> 0 or extract(second from local_start) <> 0 then
    return 'bad_time';
  end if;
  -- Online bookings need at least 1 hour's notice.
  if start_time < now() + interval '1 hour' then return 'too_soon'; end if;

  select break_start, break_end into b from public.branches where id = branch;
  select opens, closes into day_hours from public.branch_hours
    where branch_id = branch and weekday = extract(dow from local_start)::int;
  if not found or local_start::time < day_hours.opens or local_end::date <> local_start::date
     or local_end::time > day_hours.closes
     -- the daily break
     or (b.break_start is not null and local_start::time < b.break_end and local_end::time > b.break_start)
     -- holidays / days off
     or exists (select 1 from public.closed_dates c where c.branch_id = branch and c.day = local_start::date) then
    return 'closed';
  end if;

  if exists (select 1 from public.bookings x
             where x.branch_id = branch and x.status in ('booked', 'done') and x.id is distinct from except_booking
               and x.starts_at < end_time and x.ends_at > start_time)
     or exists (select 1 from public.booking_requests r
             where r.branch_id = branch and private.live_request(r.created_at)
               and r.starts_at < end_time and r.ends_at > start_time) then
    return 'taken';
  end if;
  return null;
end;
$$;
revoke all on function private.online_time_problem(uuid, timestamptz, timestamptz, uuid) from public, anon, authenticated;

-- ---------- Request a booking: same rules as 0013, now through the shared check ----------
create or replace function public.request_booking(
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
  problem text;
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

  problem := private.online_time_problem(branch, start_time, end_time);
  if problem is not null then raise exception 'refused' using errcode = 'P0001', hint = problem; end if;

  secret := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.booking_requests (account_id, branch_id, service_id, starts_at, ends_at, name, phone, email, token_hash)
  values (salon.id, branch, service, start_time, end_time, trim(customer_name), customer_phone, lower(customer_email),
          private.token_hash(secret));

  return json_build_object('token', secret, 'salon', salon.name, 'service', svc.name, 'starts_at', start_time);
end;
$$;

-- ---------- Confirm: same as 0010, plus the booking keeps the link's scrambled secret ----------
create or replace function public.confirm_booking_request(token text)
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
    return json_build_object('expired', true);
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

  -- Delete the request first: its secret moves to the booking, and both columns must stay unique.
  delete from public.booking_requests where id = req.id;
  insert into public.bookings (account_id, branch_id, customer_id, service_id, starts_at, ends_at, status, source, manage_token_hash)
  values (req.account_id, req.branch_id, customer, req.service_id, req.starts_at, req.ends_at, 'booked', 'online', req.token_hash);

  select json_build_object('salon', a.name, 'service', s.name, 'starts_at', req.starts_at) into result
  from public.accounts a, public.services s where a.id = req.account_id and s.id = req.service_id;
  return result;
end;
$$;

-- ---------- Busy times for the public page: same as 0009, and "came" counts as busy ----------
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
      where b.branch_id = branch and b.status in ('booked', 'done') and b.starts_at < to_time and b.ends_at > from_time
    union all
    select r.starts_at, r.ends_at from public.booking_requests r
      where r.branch_id = branch and private.live_request(r.created_at) and r.starts_at < to_time and r.ends_at > from_time
    order by 1;
end;
$$;

-- ---------- Customer's own booking, by the secret from their email ----------
-- What the manage page shows. No customer details (the link can be forwarded). Null if the link is wrong.
create function public.manage_details(token text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'salon', a.name, 'slug', a.slug, 'service', s.name, 'service_id', s.id,
    'starts_at', b.starts_at, 'ends_at', b.ends_at, 'status', b.status,
    'cancelled_by_customer', b.cancelled_by_customer, 'moves_left', 2 - b.customer_moves,
    'can_change', b.status = 'booked' and b.starts_at > now() + interval '2 hours')
  from public.bookings b
  join public.accounts a on a.id = b.account_id
  join public.services s on s.id = b.service_id
  where b.manage_token_hash = private.token_hash(token) and b.source = 'online';
$$;

-- The booking behind a link, locked, if the customer may still change it. Raises with a hint otherwise.
create function private.changeable_booking(token text)
returns public.bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_booking public.bookings;
begin
  select * into found_booking from public.bookings
    where manage_token_hash = private.token_hash(token) and source = 'online';
  if not found then raise exception 'invalid' using errcode = 'P0001', hint = 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtext('book:' || found_booking.branch_id::text));
  select * into found_booking from public.bookings where id = found_booking.id for update;
  if found_booking.status <> 'booked' then raise exception 'not active' using errcode = 'P0001', hint = 'not_active'; end if;
  if found_booking.starts_at <= now() + interval '2 hours' then
    raise exception 'too late' using errcode = 'P0001', hint = 'too_late';
  end if;
  return found_booking;
end;
$$;
revoke all on function private.changeable_booking(text) from public, anon, authenticated;

create function public.customer_cancel_booking(token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_booking public.bookings := private.changeable_booking(token);
begin
  update public.bookings set status = 'cancelled', cancelled_by_customer = true where id = found_booking.id;
end;
$$;

-- Keeps the booking's length; checks the new time like a new online booking (its own old time doesn't count).
create function public.customer_move_booking(token text, new_start timestamptz)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_booking public.bookings := private.changeable_booking(token);
  new_end timestamptz := new_start + (found_booking.ends_at - found_booking.starts_at);
  problem text;
begin
  if found_booking.customer_moves >= 2 then raise exception 'no moves left' using errcode = 'P0001', hint = 'no_moves'; end if;
  problem := private.online_time_problem(found_booking.branch_id, new_start, new_end, found_booking.id);
  if problem is not null then raise exception 'refused' using errcode = 'P0001', hint = problem; end if;
  update public.bookings
    set starts_at = new_start, ends_at = new_end, customer_moves = customer_moves + 1
    where id = found_booking.id;
  return json_build_object('starts_at', new_start);
end;
$$;

-- Server-only (like request_booking since 0011): the app calls these with the secret key after checking the input.
revoke all on function public.manage_details(text) from public, anon, authenticated;
revoke all on function public.customer_cancel_booking(text) from public, anon, authenticated;
revoke all on function public.customer_move_booking(text, timestamptz) from public, anon, authenticated;
grant execute on function public.manage_details(text) to service_role;
grant execute on function public.customer_cancel_booking(text) to service_role;
grant execute on function public.customer_move_booking(text, timestamptz) to service_role;
