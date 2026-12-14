-- 0012: Erasing a customer's personal details (DPDP). Setting erased_at wipes name, mobile, email and note,
-- and once erased the details can never be written back, by anyone. Bookings stay, with time and service only.

create function private.keep_erased()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.erased_at is not null or new.erased_at is not null then
    new.erased_at := coalesce(old.erased_at, new.erased_at);
    new.name := 'Erased customer';
    new.phone := null;
    new.email := null;
    new.note := null;
  end if;
  return new;
end;
$$;

create trigger customers_keep_erased before update on public.customers
  for each row execute function private.keep_erased();
