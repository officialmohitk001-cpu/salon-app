-- Phase 2, step 2: import clients. Both functions run with the caller's own permissions, so the
-- front-desk and salon rules on public.clients apply to every row.

-- Which of these mobiles are already clients (for the preview).
create function public.known_mobiles(p_mobiles text[]) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(mobile), '{}') from public.clients
  where salon_id = private.my_salon_id() and mobile = any (p_mobiles)
$$;

-- Adds new clients. For existing ones it fills in empty details only and never replaces anything.
create function public.import_clients(p_rows jsonb) returns jsonb
language sql set search_path = '' as $$
  with saved as (
    insert into public.clients as c (salon_id, name, mobile, email, gender, birthday, anniversary, notes, tags)
    select private.my_salon_id(), r.name, r.mobile, r.email, r.gender, r.birthday, r.anniversary, r.notes, r.tags
    from jsonb_to_recordset(p_rows) as r (
      name text, mobile text, email text, gender text, birthday date, anniversary date, notes text, tags text[]
    )
    on conflict (salon_id, mobile) do update set
      email = coalesce(c.email, excluded.email),
      gender = coalesce(c.gender, excluded.gender),
      birthday = coalesce(c.birthday, excluded.birthday),
      anniversary = coalesce(c.anniversary, excluded.anniversary),
      notes = case when c.notes = '' then excluded.notes else c.notes end,
      tags = case when c.tags = '{}' then excluded.tags else c.tags end
    where (c.email is null and excluded.email is not null)
       or (c.gender is null and excluded.gender is not null)
       or (c.birthday is null and excluded.birthday is not null)
       or (c.anniversary is null and excluded.anniversary is not null)
       or (c.notes = '' and excluded.notes <> '')
       or (c.tags = '{}' and excluded.tags <> '{}')
    returning c.xmax = 0 as is_new -- 0 for a freshly added row
  )
  select jsonb_build_object(
    'added', count(*) filter (where is_new), 'updated', count(*) filter (where not is_new)
  ) from saved
$$;

revoke execute on function public.known_mobiles, public.import_clients from public, anon;
grant execute on function public.known_mobiles, public.import_clients to authenticated;
