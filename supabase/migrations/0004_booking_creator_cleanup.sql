-- 0004: Lock booking creator/time only against signed-in people and visitors.
-- The database's own cleanup (deleting a login sets created_by to null) must still work.

create or replace function private.touch_booking()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  elsif current_user in ('authenticated', 'anon') then
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
