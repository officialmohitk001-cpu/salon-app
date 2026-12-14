-- 0013: Salon logo, a daily break, holidays / days off, and a 1-hour minimum notice for online bookings.

-- ---------- Logo ----------
-- Stored in the public "logos" storage bucket at "<salon id>/logo-<number>.webp". Anyone can view a logo;
-- only members of that salon can add, replace or delete files in its folder.
alter table public.accounts
  add column logo_path text,
  add constraint accounts_logo_path_check
    check (logo_path is null or (logo_path ~ '^[0-9a-f-]{36}/logo-[0-9]+\.webp$' and logo_path like id::text || '/%'));
grant update (name, logo_path) on public.accounts to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 524288, array['image/webp'])
on conflict (id) do nothing;

-- Is the first folder of this storage path a salon the signed-in person belongs to? (No cast, so bad paths simply fail.)
create function private.owns_logo_folder(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.account_members m
    where m.user_id = (select auth.uid()) and m.account_id::text = (storage.foldername(object_name))[1]
  );
$$;
grant execute on function private.owns_logo_folder(text) to authenticated;

create policy logos_select_own on storage.objects for select to authenticated
  using (bucket_id = 'logos' and private.owns_logo_folder(name));
create policy logos_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and private.owns_logo_folder(name));
create policy logos_update_own on storage.objects for update to authenticated
  using (bucket_id = 'logos' and private.owns_logo_folder(name))
  with check (bucket_id = 'logos' and private.owns_logo_folder(name));
create policy logos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and private.owns_logo_folder(name));

-- ---------- Daily break ----------
alter table public.branches
  add column break_start time,
  add column break_end time,
  add constraint branches_break_check
    check ((break_start is null) = (break_end is null) and (break_start is null or break_end > break_start));

-- ---------- Holidays / days off ----------
create table public.closed_dates (
  account_id uuid not null references public.accounts (id) on delete cascade,
  branch_id uuid not null,
  day date not null,
  note text check (length(note) <= 100),
  primary key (branch_id, day),
  foreign key (account_id, branch_id) references public.branches (account_id, id) on delete cascade
);
alter table public.closed_dates enable row level security;
revoke all on public.closed_dates from anon, authenticated;
grant all on public.closed_dates to service_role;
grant select, insert, update, delete on public.closed_dates to authenticated;
create policy closed_dates_all on public.closed_dates for all to authenticated
  using (private.is_member(account_id)) with check (private.is_member(account_id));

-- ---------- Public salon info: now with logo, address, phone, break and days off (dates only, no notes) ----------
create or replace function public.booking_page(page_slug text)
returns json
language sql
stable
security definer
set search_path = ''
as $$
  select json_build_object(
    'name', a.name,
    'logo_path', a.logo_path,
    'address', b.address,
    'phone', b.phone,
    'break', case when b.break_start is null then null
                  else json_build_object('start', to_char(b.break_start, 'HH24:MI'), 'end', to_char(b.break_end, 'HH24:MI')) end,
    'closed', coalesce((
      select json_agg(to_char(c.day, 'YYYY-MM-DD') order by c.day)
      from public.closed_dates c
      where c.branch_id = b.id and c.day >= (now() at time zone 'Asia/Kolkata')::date - 1
        and c.day <= (now() at time zone 'Asia/Kolkata')::date + 31
    ), '[]'::json),
    'services', coalesce((
      select json_agg(json_build_object('id', s.id, 'name', s.name, 'length_minutes', s.length_minutes, 'price_paise', s.price_paise) order by s.name)
      from public.services s where s.account_id = a.id and s.active
    ), '[]'::json),
    'hours', coalesce((
      select json_agg(json_build_object('weekday', h.weekday, 'opens', to_char(h.opens, 'HH24:MI'), 'closes', to_char(h.closes, 'HH24:MI')) order by h.weekday)
      from public.branch_hours h where h.branch_id = b.id
    ), '[]'::json)
  )
  from public.accounts a
  left join public.branches b on b.id = private.main_branch(a.id)
  where a.slug = page_slug;
$$;

-- ---------- Request a booking: same as 0009, plus break, holidays, 1-hour notice, 30-minute steps, 7 days ----------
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
  branch record;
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
  select id, break_start, break_end into branch from public.branches where id = private.main_branch(salon.id);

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
  if start_time > now() + interval '8 days'
     or extract(minute from local_start)::int % 30 <> 0 or extract(second from local_start) <> 0 then
    raise exception 'bad time' using errcode = 'P0001', hint = 'bad_time';
  end if;
  -- Online bookings need at least 1 hour's notice.
  if start_time < now() + interval '1 hour' then
    raise exception 'too soon' using errcode = 'P0001', hint = 'too_soon';
  end if;

  select opens, closes into day_hours from public.branch_hours
    where branch_id = branch.id and weekday = extract(dow from local_start)::int;
  if not found or local_start::time < day_hours.opens or local_end::date <> local_start::date
     or local_end::time > day_hours.closes
     -- the daily break
     or (branch.break_start is not null and local_start::time < branch.break_end and local_end::time > branch.break_start)
     -- holidays / days off
     or exists (select 1 from public.closed_dates c where c.branch_id = branch.id and c.day = local_start::date) then
    raise exception 'closed' using errcode = 'P0001', hint = 'closed';
  end if;

  perform pg_advisory_xact_lock(hashtext('book:' || branch.id::text));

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
             where b.branch_id = branch.id and b.status = 'booked' and b.starts_at < end_time and b.ends_at > start_time)
     or exists (select 1 from public.booking_requests r
             where r.branch_id = branch.id and r.starts_at < end_time and r.ends_at > start_time) then
    raise exception 'taken' using errcode = 'P0001', hint = 'taken';
  end if;

  secret := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.booking_requests (account_id, branch_id, service_id, starts_at, ends_at, name, phone, email, token_hash)
  values (salon.id, branch.id, service, start_time, end_time, trim(customer_name), customer_phone, lower(customer_email),
          private.token_hash(secret));

  return json_build_object('token', secret, 'salon', salon.name, 'service', svc.name, 'starts_at', start_time);
end;
$$;
