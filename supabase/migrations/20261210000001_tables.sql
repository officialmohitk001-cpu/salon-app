-- Version-1 tables. Money is integer paise, percentages are basis points (500 = 5%), times are UTC.
-- Every link between tables includes salon_id, so a record can never point at another salon's data.

create extension if not exists btree_gist with schema extensions;

create table public.salons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  state_code text not null check (state_code ~ '^[0-9]{2}$'),
  tax_mode text not null check (tax_mode in ('gst', 'none')),
  gstin text check (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  prices_include_tax boolean not null default true,
  invoice_prefix text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9-]{1,6}$'),
  whatsapp_number text check (whatsapp_number ~ '^\+91[6-9][0-9]{9}$'),
  cancellation_policy text not null default '',
  created_at timestamptz not null default now(),
  -- GST salons must have a GSTIN from their own state; "No GST" salons must not have one.
  check (case tax_mode when 'gst' then gstin is not null and left(gstin, 2) = state_code else gstin is null end)
);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  name text not null default 'Main',
  address text not null check (length(trim(address)) > 0),
  opens_at time not null,
  closes_at time not null,
  weekly_offs smallint[] not null default '{}' check (weekly_offs <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  created_at timestamptz not null default now(),
  check (closes_at > opens_at),
  unique (salon_id, id)
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  user_id uuid references auth.users (id) on delete set null, -- set when the person first logs in
  name text not null check (length(trim(name)) between 1 and 80),
  mobile text not null check (mobile ~ '^\+91[6-9][0-9]{9}$'),
  role text not null check (role in ('owner', 'receptionist', 'stylist')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, id)
);
-- Unique per salon only: a wider rule would tell one salon which numbers another salon uses.
create unique index staff_mobile_active on public.staff (salon_id, mobile) where active;
create index on public.staff (mobile) where user_id is null;
-- In version 1 a person works at one salon at a time.
create unique index staff_user_active on public.staff (user_id) where active;
create index on public.staff (salon_id);

-- Separate from staff so colleagues can see names without seeing each other's commission.
create table public.staff_commissions (
  staff_id uuid primary key,
  salon_id uuid not null references public.salons (id),
  commission_bps integer not null default 0 check (commission_bps between 0 and 10000),
  foreign key (salon_id, staff_id) references public.staff (salon_id, id)
);

-- 0 = Sunday. Several rows on one day are allowed (a split shift leaves a break in between).
create table public.staff_hours (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  staff_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  check (ends_at > starts_at),
  unique (staff_id, weekday, starts_at),
  foreign key (salon_id, staff_id) references public.staff (salon_id, id)
);

create table public.staff_leave (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  staff_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '',
  check (ends_at > starts_at),
  foreign key (salon_id, staff_id) references public.staff (salon_id, id)
);
create index on public.staff_leave (staff_id, starts_at);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  name text not null check (length(trim(name)) between 1 and 120),
  category text not null default '',
  duration_min integer not null check (duration_min between 5 and 720),
  buffer_min integer not null default 0 check (buffer_min between 0 and 240),
  price_paise bigint not null check (price_paise >= 0),
  sac text not null check (sac ~ '^[0-9]{4,8}$'),
  gst_bps integer not null check (gst_bps between 0 and 10000),
  return_interval_days integer check (return_interval_days between 1 and 730),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, id)
);
create unique index services_name on public.services (salon_id, lower(name));

create table public.products (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  name text not null check (length(trim(name)) between 1 and 120),
  price_paise bigint not null check (price_paise >= 0),
  hsn text not null check (hsn ~ '^[0-9]{4,8}$'),
  gst_bps integer not null check (gst_bps between 0 and 10000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, id)
);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  name text not null check (length(trim(name)) between 1 and 120),
  mobile text not null check (mobile ~ '^\+91[6-9][0-9]{9}$'),
  gender text check (gender in ('female', 'male', 'other')),
  birthday date,
  anniversary date,
  notes text not null default '',
  tags text[] not null default '{}',
  whatsapp_consent boolean not null default false,
  whatsapp_consent_at timestamptz,
  whatsapp_consent_source text,
  created_at timestamptz not null default now(),
  check (not whatsapp_consent or (whatsapp_consent_at is not null and whatsapp_consent_source is not null)),
  unique (salon_id, mobile),
  unique (salon_id, id)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  location_id uuid not null,
  client_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'booked' check (
    status in ('booked', 'confirmed', 'checked_in', 'in_service', 'completed', 'no_show', 'cancelled')
  ),
  source text not null check (source in ('walk_in', 'phone', 'online', 'ai')),
  deposit_paise bigint not null default 0 check (deposit_paise >= 0),
  created_by uuid, -- empty for online bookings
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (salon_id, id),
  foreign key (salon_id, location_id) references public.locations (salon_id, id),
  foreign key (salon_id, client_id) references public.clients (salon_id, id),
  foreign key (salon_id, created_by) references public.staff (salon_id, id)
);
create index on public.appointments (salon_id, starts_at);
create index on public.appointments (client_id);

create table public.appointment_items (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  appointment_id uuid not null,
  service_id uuid not null,
  staff_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  busy_until timestamptz not null, -- ends_at plus the service's buffer time
  price_paise bigint not null check (price_paise >= 0),
  notes text not null default '',
  blocks_calendar boolean not null default true, -- kept in step with appointments.status by triggers
  check (ends_at > starts_at and busy_until >= ends_at),
  foreign key (salon_id, appointment_id) references public.appointments (salon_id, id),
  foreign key (salon_id, service_id) references public.services (salon_id, id),
  foreign key (salon_id, staff_id) references public.staff (salon_id, id),
  -- Makes double-booking a staff member impossible, even from two computers at once.
  constraint no_double_booking exclude using gist (
    staff_id with =,
    tstzrange(starts_at, busy_until) with &&
  ) where (blocks_calendar)
);
create index on public.appointment_items (appointment_id);

create table public.packages (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  service_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 120),
  sessions integer not null check (sessions > 0),
  price_paise bigint not null check (price_paise >= 0),
  validity_days integer not null check (validity_days > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (salon_id, id),
  foreign key (salon_id, service_id) references public.services (salon_id, id)
);

create table public.client_packages (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  client_id uuid not null,
  package_id uuid not null,
  sessions_total integer not null check (sessions_total > 0),
  sessions_left integer not null,
  expires_on date not null,
  created_at timestamptz not null default now(),
  check (sessions_left between 0 and sessions_total),
  unique (salon_id, id),
  foreign key (salon_id, client_id) references public.clients (salon_id, id),
  foreign key (salon_id, package_id) references public.packages (salon_id, id)
);
create index on public.client_packages (client_id);

-- Last number used per salon, per series, per financial year. Keeps bill numbers free of gaps.
create table public.invoice_counters (
  salon_id uuid not null references public.salons (id),
  series text not null check (series in ('invoice', 'credit_note')),
  financial_year text not null check (financial_year ~ '^[0-9]{4}-[0-9]{2}$'),
  last_number integer not null default 0 check (last_number >= 0),
  primary key (salon_id, series, financial_year)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  appointment_id uuid,
  client_id uuid,
  financial_year text not null check (financial_year ~ '^[0-9]{4}-[0-9]{2}$'),
  sequence integer not null check (sequence > 0),
  number text not null,
  issued_at timestamptz not null default now(),
  tax_mode text not null check (tax_mode in ('gst', 'none')),
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  cgst_paise bigint not null default 0 check (cgst_paise >= 0),
  sgst_paise bigint not null default 0 check (sgst_paise >= 0),
  total_paise bigint not null check (total_paise >= 0),
  status text not null default 'issued' check (status in ('issued', 'cancelled')),
  check (tax_mode = 'gst' or (cgst_paise = 0 and sgst_paise = 0)),
  unique (salon_id, id),
  unique (salon_id, financial_year, sequence),
  foreign key (salon_id, appointment_id) references public.appointments (salon_id, id),
  foreign key (salon_id, client_id) references public.clients (salon_id, id)
);
create index on public.invoices (salon_id, issued_at);

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  invoice_id uuid not null,
  service_id uuid,
  product_id uuid,
  staff_id uuid,
  description text not null,
  tax_code text not null, -- SAC or HSN as printed on the bill
  quantity integer not null default 1 check (quantity > 0),
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  discount_paise bigint not null default 0 check (discount_paise >= 0),
  taxable_paise bigint not null check (taxable_paise >= 0),
  gst_bps integer not null check (gst_bps between 0 and 10000),
  cgst_paise bigint not null default 0 check (cgst_paise >= 0),
  sgst_paise bigint not null default 0 check (sgst_paise >= 0),
  check (num_nonnulls(service_id, product_id) <= 1),
  foreign key (salon_id, invoice_id) references public.invoices (salon_id, id),
  foreign key (salon_id, service_id) references public.services (salon_id, id),
  foreign key (salon_id, product_id) references public.products (salon_id, id),
  foreign key (salon_id, staff_id) references public.staff (salon_id, id)
);
create index on public.invoice_lines (invoice_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  invoice_id uuid not null,
  mode text not null check (mode in ('cash', 'upi', 'card', 'package')),
  amount_paise bigint not null check (amount_paise > 0),
  reference text not null default '',
  client_package_id uuid,
  paid_at timestamptz not null default now(),
  check ((mode = 'package') = (client_package_id is not null)),
  foreign key (salon_id, invoice_id) references public.invoices (salon_id, id),
  foreign key (salon_id, client_package_id) references public.client_packages (salon_id, id)
);
create index on public.payments (invoice_id);

create table public.credit_notes (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  invoice_id uuid not null,
  financial_year text not null check (financial_year ~ '^[0-9]{4}-[0-9]{2}$'),
  sequence integer not null check (sequence > 0),
  number text not null,
  amount_paise bigint not null check (amount_paise > 0),
  reason text not null,
  created_by uuid not null,
  issued_at timestamptz not null default now(),
  unique (salon_id, financial_year, sequence),
  foreign key (salon_id, invoice_id) references public.invoices (salon_id, id),
  foreign key (salon_id, created_by) references public.staff (salon_id, id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  client_id uuid not null,
  appointment_id uuid,
  direction text not null check (direction in ('in', 'out')),
  category text check (category in ('utility', 'marketing', 'service')),
  template text,
  body text not null,
  status text not null check (status in ('received', 'queued', 'sent', 'delivered', 'read', 'failed')),
  cost_paise bigint not null default 0 check (cost_paise >= 0),
  sent_at timestamptz not null default now(),
  unique (salon_id, id),
  foreign key (salon_id, client_id) references public.clients (salon_id, id),
  foreign key (salon_id, appointment_id) references public.appointments (salon_id, id)
);
create index on public.messages (client_id, sent_at);

create table public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  message_id uuid not null,
  appointment_id uuid,
  proposed_action jsonb not null,
  status text not null default 'proposed' check (status in ('proposed', 'approved', 'rejected', 'handed_over')),
  decided_by uuid,
  result jsonb,
  created_at timestamptz not null default now(),
  foreign key (salon_id, message_id) references public.messages (salon_id, id),
  foreign key (salon_id, appointment_id) references public.appointments (salon_id, id),
  foreign key (salon_id, decided_by) references public.staff (salon_id, id)
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons (id),
  staff_id uuid,
  table_name text not null,
  record_id uuid not null,
  action text not null,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now(),
  foreign key (salon_id, staff_id) references public.staff (salon_id, id)
);
create index on public.audit_log (salon_id, created_at);
