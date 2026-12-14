-- 0010: Make sure unconfirmed online requests (and the details in them) are really deleted after 30 minutes.
-- 1) confirm_booking_request: an expired link deletes the request and answers "expired" instead of raising
--    (raising would undo the delete).
-- 2) A database job deletes expired requests every 10 minutes, whatever else happens.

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

  insert into public.bookings (account_id, branch_id, customer_id, service_id, starts_at, ends_at, status, source)
  values (req.account_id, req.branch_id, customer, req.service_id, req.starts_at, req.ends_at, 'booked', 'online');

  select json_build_object('salon', a.name, 'service', s.name, 'starts_at', req.starts_at) into result
  from public.accounts a, public.services s where a.id = req.account_id and s.id = req.service_id;
  delete from public.booking_requests where id = req.id;
  return result;
end;
$$;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'delete-expired-booking-requests',
  '*/10 * * * *',
  $$delete from public.booking_requests where created_at < now() - interval '30 minutes'$$
);
