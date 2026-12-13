-- 0001: Version 1 tables. Every row carries account_id (the salon it belongs to).
-- Links between tables include account_id, so a row can only point at rows of the same salon.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now()
);

create table public.account_members (
  account_id uuid not null references public.accounts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner')),
  created_at timestamptz not null default now(),
  primary key (account_id, user_id)
);
create index account_members_user_idx on public.account_members (user_id);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  address text check (length(address) <= 300),
  created_at timestamptz not null default now(),
  unique (account_id, id)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  length_minutes integer not null check (length_minutes between 5 and 600),
  price_paise integer check (price_paise >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (account_id, id)
);

-- Phone is not unique: families in India often share one phone.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  note text check (length(note) <= 500),
  consent_at timestamptz,
  consent_purpose text check (length(consent_purpose) <= 300),
  erased_at timestamptz,
  created_at timestamptz not null default now(),
  unique (account_id, id)
);
create index customers_phone_idx on public.customers (account_id, phone);
-- shortcut: prefix search on name only; add trigram index if "search inside name" is needed.
create index customers_name_idx on public.customers (account_id, lower(name) text_pattern_ops);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  branch_id uuid not null,
  customer_id uuid not null,
  service_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text check (length(note) <= 500),
  status text not null default 'booked' check (status in ('booked', 'cancelled', 'done', 'no_show')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (account_id, id),
  foreign key (account_id, branch_id) references public.branches (account_id, id),
  foreign key (account_id, customer_id) references public.customers (account_id, id),
  foreign key (account_id, service_id) references public.services (account_id, id)
);
create index bookings_day_idx on public.bookings (account_id, branch_id, starts_at);
create index bookings_customer_idx on public.bookings (account_id, customer_id);

create table public.booking_history (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null,
  booking_id uuid not null,
  changed_at timestamptz not null default now(),
  changed_by uuid references auth.users (id) on delete set null,
  old_starts_at timestamptz,
  new_starts_at timestamptz,
  old_ends_at timestamptz,
  new_ends_at timestamptz,
  old_status text,
  new_status text,
  foreign key (account_id, booking_id) references public.bookings (account_id, id) on delete cascade
);
create index booking_history_booking_idx on public.booking_history (account_id, booking_id, changed_at);
