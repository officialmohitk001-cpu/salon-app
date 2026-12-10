-- Phase 2, step 1: the front desk can add and edit clients.
alter table public.clients
  add column email text check (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+$');

-- Client messages start with email and may add WhatsApp later, so one consent covers both.
alter table public.clients rename column whatsapp_consent to message_consent;
alter table public.clients rename column whatsapp_consent_at to message_consent_at; -- last time it was given or withdrawn
alter table public.clients rename column whatsapp_consent_source to message_consent_source;

-- The database stamps consent itself, so the date and source cannot be forgotten or made up.
create function private.stamp_consent() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.message_consent then
      new.message_consent_at := coalesce(new.message_consent_at, now());
      new.message_consent_source := coalesce(new.message_consent_source, 'front_desk');
    end if;
  elsif new.message_consent <> old.message_consent then
    new.message_consent_at := now();
    new.message_consent_source := 'front_desk';
  end if;
  return new;
end $$;
revoke execute on function private.stamp_consent from public;
create trigger stamp_consent before insert or update on public.clients
  for each row execute function private.stamp_consent();

create policy "front desk adds" on public.clients for insert to authenticated
  with check (salon_id = (select private.my_salon_id()) and (select private.my_role()) in ('owner', 'receptionist'));
create policy "front desk edits" on public.clients for update to authenticated
  using (salon_id = (select private.my_salon_id()) and (select private.my_role()) in ('owner', 'receptionist'))
  with check (salon_id = (select private.my_salon_id()) and (select private.my_role()) in ('owner', 'receptionist'));

grant insert (salon_id, name, mobile, email, gender, birthday, anniversary, notes, tags, message_consent),
      update (name, mobile, email, gender, birthday, anniversary, notes, tags, message_consent)
  on public.clients to authenticated;
