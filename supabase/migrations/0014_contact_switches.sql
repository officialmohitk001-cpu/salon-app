-- 0014: The owner chooses whether the customer booking page shows the salon's address and the Call button.
-- When a switch is off, that detail is not sent to visitors at all (not just hidden on screen).

alter table public.accounts
  add column show_address boolean not null default true,
  add column show_phone boolean not null default true;
grant update (name, logo_path, show_address, show_phone) on public.accounts to authenticated;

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
    'address', case when a.show_address then b.address end,
    'phone', case when a.show_phone then b.phone end,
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
