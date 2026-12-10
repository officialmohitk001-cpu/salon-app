-- DEMO DATA for the development project only. All names and numbers are made up.
-- Log in with password glow-demo-123 as owner@glow.test, reception@glow.test or stylist@glow.test.
-- new-owner@glow.test has no salon yet, for trying out the first-time setup.

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new) -- Supabase login fails if these four are null
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', email,
  extensions.crypt('glow-demo-123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from unnest(array['owner@glow.test', 'reception@glow.test', 'stylist@glow.test', 'new-owner@glow.test']) as email;

insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), 'email', now(), now()
from auth.users where email like '%@glow.test';

insert into public.salons (id, name, state_code, tax_mode, gstin, prices_include_tax, invoice_prefix, whatsapp_number, cancellation_policy)
values ('a0000000-0000-4000-8000-000000000001', 'Glow Demo Salon', '27', 'gst', '27ABCDE1234F1Z5', true, 'GLOW',
        '+919000000001', 'Please cancel at least 2 hours before your appointment.');

insert into public.locations (id, salon_id, address, opens_at, closes_at, weekly_offs)
values ('a0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001',
        '12 Demo Street, Bandra West, Mumbai 400050', '10:00', '20:00', '{1}');

insert into public.staff (id, salon_id, name, email, mobile, role) values
  ('a0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000001', 'Priya Demo', 'owner@glow.test', '+919000000001', 'owner'),
  ('a0000000-0000-4000-8000-000000000012', 'a0000000-0000-4000-8000-000000000001', 'Ravi Demo', 'reception@glow.test', '+919000000002', 'receptionist'),
  ('a0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000001', 'Sunita Demo', 'stylist@glow.test', '+919000000003', 'stylist');

insert into public.staff_commissions (salon_id, staff_id, commission_bps) values
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000011', 0),
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000012', 0),
  ('a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000013', 1000);

-- Everyone works 10:00-20:00 except Monday (1).
insert into public.staff_hours (salon_id, staff_id, weekday, starts_at, ends_at)
select s.salon_id, s.id, d, '10:00', '20:00'
from public.staff s cross join unnest(array[0, 2, 3, 4, 5, 6]) as d
where s.salon_id = 'a0000000-0000-4000-8000-000000000001';

insert into public.services (salon_id, name, category, duration_min, buffer_min, price_paise, sac, gst_bps, return_interval_days)
select 'a0000000-0000-4000-8000-000000000001', v.* from (values
  ('Haircut - Women', 'Hair', 45, 0, 60000::bigint, '999721', 500, 30),
  ('Haircut - Men', 'Hair', 30, 0, 30000, '999721', 500, 30),
  ('Beard trim', 'Hair', 15, 0, 15000, '999721', 500, 15),
  ('Global hair colour', 'Hair', 120, 10, 350000, '999721', 500, 45),
  ('Hair spa', 'Hair', 60, 10, 120000, '999721', 500, 30),
  ('Classic facial', 'Skin', 60, 5, 150000, '999722', 500, 30),
  ('Manicure', 'Nails', 40, 5, 50000, '999722', 500, 21),
  ('Pedicure', 'Nails', 50, 5, 70000, '999722', 500, 21),
  ('Full arms wax', 'Waxing', 30, 5, 40000, '999729', 500, 30),
  ('Eyebrow threading', 'Threading', 10, 0, 6000, '999729', 500, 15)
) as v;

insert into public.clients (salon_id, name, mobile, gender, tags, whatsapp_consent, whatsapp_consent_at, whatsapp_consent_source)
select 'a0000000-0000-4000-8000-000000000001', name,
       '+9190000001' || lpad(n::text, 2, '0'),
       case when n % 3 = 0 then 'male' else 'female' end,
       case when n in (1, 7) then array['VIP'] else '{}'::text[] end,
       n % 5 <> 0,
       case when n % 5 <> 0 then now() end,
       case when n % 5 <> 0 then 'demo' end
from unnest(array[
  'Aarti Demo', 'Bhavna Demo', 'Chirag Demo', 'Deepa Demo', 'Esha Demo', 'Farhan Demo', 'Gauri Demo',
  'Heena Demo', 'Imran Demo', 'Jyoti Demo', 'Kavita Demo', 'Lokesh Demo', 'Meera Demo', 'Neha Demo',
  'Omkar Demo', 'Pooja Demo', 'Ritu Demo', 'Sameer Demo', 'Tara Demo', 'Urvashi Demo'
]) with ordinality as c (name, n);

-- Four haircuts for the stylist tomorrow (India time), one hour apart from 11:00.
with booked as (
  insert into public.appointments (salon_id, location_id, client_id, starts_at, ends_at, status, source, created_by)
  select c.salon_id, 'a0000000-0000-4000-8000-000000000002', c.id, t.at, t.at + interval '45 minutes', 'booked', 'phone',
         'a0000000-0000-4000-8000-000000000012'
  from (select *, row_number() over (order by mobile) as n from public.clients
        where salon_id = 'a0000000-0000-4000-8000-000000000001') c
  cross join lateral (
    select (((now() at time zone 'Asia/Kolkata')::date + 1) + time '10:00' + c.n * interval '1 hour')
           at time zone 'Asia/Kolkata' as at
  ) t
  where c.n <= 4
  returning id, salon_id, starts_at, ends_at
)
insert into public.appointment_items (salon_id, appointment_id, service_id, staff_id, starts_at, ends_at, busy_until, price_paise)
select b.salon_id, b.id, s.id, 'a0000000-0000-4000-8000-000000000013', b.starts_at, b.ends_at, b.ends_at, s.price_paise
from booked b join public.services s on s.salon_id = b.salon_id and s.name = 'Haircut - Women';
