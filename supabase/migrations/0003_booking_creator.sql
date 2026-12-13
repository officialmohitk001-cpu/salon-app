-- 0003: The database, not the person, sets who created a booking and when. They can't be faked or changed later.

create or replace function private.touch_booking()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger bookings_touch on public.bookings;
create trigger bookings_touch before insert or update on public.bookings
  for each row execute function private.touch_booking();
