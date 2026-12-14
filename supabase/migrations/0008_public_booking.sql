-- 0008: Three public actions for the customer booking page. Visitors still cannot read any table;
-- these return only what the page needs and check every request again here, at the trust boundary.
-- A "pending" online booking holds its time for 30 minutes while waiting for email confirmation.

create function private.main_branch(target_account uuid)
returns uuid
language sql
stable
set search_path = ''
as $$
  select id from public.branches where account_id = target_account order by created_at, id limit 1;
$$;

-- Is this booking holding its time? Confirmed bookings always; waiting ones for 30 minutes.
create function private.holds_time(status text, created_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select status = 'booked' or (status = 'pending' and created_at > now() - interval '30 minutes');
$$;

-- Salon name, active services and opening hours. Nothing about customers.
create function public.booking_page(page_slug text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'name', a.name,
    'services', coalesce((
      select json_agg(json_build_object('id', s.id, 'name', s.name, 'length_minutes', s.length_minutes, 'price_paise', s.price_paise) order by s.name)
      from public.services s where s.account_id = a.id and s.active
    ), '[]'::json),
    'hours', coalesce((
      select json_agg(json_build_object('weekday', h.weekday, 'opens', to_char(h.opens, 'HH24:MI'), 'closes', to_char(h.closes, 'HH24:MI')) order by h.weekday)
      from public.branch_hours h where h.branch_id = private.main_branch(a.id)
    ), '[]'::json)
  )
  from public.accounts a
  where a.slug = page_slug;
$$;

-- Start and end of bookings holding time in a window of at most 16 days. No names, phones or services.
create function public.busy_times(page_slug text, from_time timestamptz, to_time timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if to_time - from_time > interval '16 days' or to_time < from_time then
    raise exception 'window too large' using errcode = 'P0001', hint = 'bad_window';
  end if;
  return query
    select b.starts_at, b.ends_at
    from public.bookings b
    join public.accounts a on a.id = b.account_id
    where a.slug = page_slug
      and b.branch_id = private.main_branch(a.id)
      and private.holds_time(b.status, b.created_at)
      and b.starts_at < to_time and b.ends_at > from_time
    order by b.starts_at;
end;
$$;

-- Saves an online booking request as "pending". Every rule is checked here, not only on the page.
create function public.request_booking(
  page_slug text,
  service uuid,
  start_time timestamptz,
  customer_name text,
  customer_phone text,
  customer_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  salon record;
  branch uuid;
  svc_length integer;
  end_time timestamptz;
  local_start timestamp := start_time at time zone 'Asia/Kolkata';
  local_end timestamp;
  day_hours record;
  customer uuid;
  booking uuid;
begin
  select id, name into salon from public.accounts where slug = page_slug;
  if not found then raise exception 'no salon' using errcode = 'P0001', hint = 'not_found'; end if;
  branch := private.main_branch(salon.id);

  select length_minutes into svc_length from public.services
    where id = service and account_id = salon.id and active;
  if not found then raise exception 'no service' using errcode = 'P0001', hint = 'bad_service'; end if;

  if length(trim(coalesce(customer_name, ''))) not between 1 and 100
     or coalesce(customer_phone, '') !~ '^\+91[6-9][0-9]{9}$'
     or coalesce(customer_email, '') !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(customer_email) > 254 then
    raise exception 'bad details' using errcode = 'P0001', hint = 'bad_details';
  end if;

  end_time := start_time + make_interval(mins => svc_length);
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

  -- One request at a time per branch, so two people can't take the same time.
  perform pg_advisory_xact_lock(hashtext('book:' || branch::text));

  if (select count(*) from public.bookings b join public.customers c on c.id = b.customer_id
      where b.account_id = salon.id and b.source = 'online' and b.created_at > now() - interval '1 day'
        and (c.phone = customer_phone or lower(c.email) = lower(customer_email))) >= 3 then
    raise exception 'too many' using errcode = 'P0001', hint = 'too_many';
  end if;

  if exists (select 1 from public.bookings b
             where b.branch_id = branch and private.holds_time(b.status, b.created_at)
               and b.starts_at < end_time and b.ends_at > start_time) then
    raise exception 'taken' using errcode = 'P0001', hint = 'taken';
  end if;

  -- Reuse a customer only when both phone and email match, so strangers can't attach to someone else's record.
  select id into customer from public.customers
    where account_id = salon.id and phone = customer_phone and lower(email) = lower(customer_email) and erased_at is null
    limit 1;
  if customer is null then
    insert into public.customers (account_id, name, phone, email, consent_at, consent_purpose)
    values (salon.id, trim(customer_name), customer_phone, lower(customer_email), now(),
            left('Online booking at ' || salon.name || ': name, mobile and email stored to manage bookings', 300))
    returning id into customer;
  end if;

  insert into public.bookings (account_id, branch_id, customer_id, service_id, starts_at, ends_at, status, source)
  values (salon.id, branch, customer, service, start_time, end_time, 'pending', 'online')
  returning id into booking;
  return booking;
end;
$$;

revoke all on function public.booking_page(text) from public;
revoke all on function public.busy_times(text, timestamptz, timestamptz) from public;
revoke all on function public.request_booking(text, uuid, timestamptz, text, text, text) from public;
grant execute on function public.booking_page(text) to anon, authenticated;
grant execute on function public.busy_times(text, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.request_booking(text, uuid, timestamptz, text, text, text) to anon, authenticated;
