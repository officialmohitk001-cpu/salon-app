# Database

> Complete data model for the MVP. **Status: APPROVED baseline.** Claude Code may propose fixes
> at kickoff (START_PROMPT.md) before TASK-003 creates the migrations. After that, change the
> schema only via new migrations + an update to this file.

## 1. Technology and conventions
- Supabase Postgres (Mumbai). Extensions: `pgcrypto` (UUIDs), `btree_gist` (no-overlap
  constraint), `pg_trgm` (fast partial search).
- Drizzle schema in `drizzle/schema/*.ts`; RLS policies, exclusion constraints and triggers in
  hand-written SQL migrations.
- Primary keys: `uuid` (`gen_random_uuid()`), except `audit_logs` (`bigint identity`).
- Every business table has `salon_id uuid not null` → `salons.id`; operational tables also
  have `branch_id uuid not null` → `branches.id` (one default branch in the MVP).
- Timestamps: `created_at timestamptz default now()`, `updated_at` (trigger), all UTC.
- Money: `bigint` paise, `check (… >= 0)` where it can't be negative. Tax rates: `integer`
  basis points (`500` = 5%).
- Soft delete: `deleted_at timestamptz` on clients, services, products and staff. Never
  hard-delete anything referenced by a bill.
- Enums are Postgres enums (listed in §3).

## 2. ER overview

```
salons 1─* branches
salons 1─* staff ─* staff_services *─1 services *─1 service_categories
             │ └─* staff_shifts, staff_leaves         services 1─* service_variants
salons 1─* products
salons 1─* clients 1─* client_ledger
appointments 1─* appointment_services ─1 staff_busy_slots (no-overlap per staff)
blocked_times ───────────────────────── staff_busy_slots
queue_entries ─> bills
bills 1─* bill_lines 1─* bill_line_staff
bills 1─* payments · tips · client_ledger
document_counters (salon, doc_type, FY)
day_closings · petty_expenses · approval_requests · audit_logs
```

## 3. Enums
`salon_type`: men, women, unisex · `gst_registration`: regular, composition, unregistered ·
`staff_role`: owner, receptionist, stylist · `staff_level`: junior, senior, expert ·
`gender_tag`: men, women, unisex · `variant_kind`: hair_length, staff_level, custom ·
`client_source`: walk_in, instagram, google, referral, online, other ·
`appt_status`: booked, confirmed, checked_in, in_service, completed, cancelled, no_show ·
`appt_source`: online, phone, walk_in · `queue_status`: waiting, in_service, done, left ·
`doc_type`: tax_invoice, bill_of_supply, receipt · `bill_status`: draft, finalised, cancelled ·
`line_kind`: service, product · `pay_method`: cash, upi, card ·
`payment_kind`: sale, due_collection, refund · `ledger_entry`: due_created, due_collected,
written_off · `approval_type`: discount, price_override · `approval_status`: pending,
approved, rejected, expired.

## 4. Tables

### Salon and setup
**salons**: id · name · slug (unique, lowercase, a–z 0–9 -) · type salon_type · address ·
state_code char(2) · phone · logo_path · gst_registration · gstin varchar(15) null (check: required
unless unregistered) · prices_include_tax bool default true · upi_vpa · slot_interval_min
(15|30) · buffer_min (0–30) · rcpt_max_discount_bp int · rcpt_max_discount_paise bigint ·
bill_footer text · printer_format (58mm|80mm|a4) · booking_enabled bool · booking_days_ahead int ·
booking_min_notice_min int · booking_auto_confirm bool · onboarding_completed_at · timestamps.

**branches**: id · salon_id · name · address · is_default bool. Unique (salon_id) where
is_default.

**working_hours**: id · salon_id · branch_id · weekday smallint 0–6 · opens_at time · closes_at
time · is_closed bool. Unique (branch_id, weekday). Check opens_at < closes_at unless closed.

**holidays**: id · salon_id · branch_id · date · reason. Unique (branch_id, date).

### Staff
**staff**: id · salon_id · user_id uuid unique → auth.users · name · phone_e164 · email ·
role staff_role · level staff_level null (stylists) · colour · photo_path · approval_pin_hash
(owner only) · is_active · deleted_at · timestamps. Unique (salon_id, email).

**staff_services**: staff_id · service_id · salon_id. PK (staff_id, service_id).

**staff_shifts**: id · salon_id · staff_id · weekday · start_time · end_time · break_start null ·
break_end null. Unique (staff_id, weekday). No row = weekly off.

**staff_leaves**: id · salon_id · staff_id · start_date · end_date · reason. Check start ≤ end.

### Catalogue
**service_categories**: id · salon_id · name · sort_order.

**services**: id · salon_id · category_id · name · gender gender_tag · duration_min int (5–600) ·
price_paise bigint · sac_code varchar(8) default '999721' · tax_rate_bp int default 500 ·
online_bookable bool · is_active · deleted_at · timestamps.

**service_variants**: id · salon_id · service_id · kind variant_kind · label · price_paise ·
duration_min null · staff_level staff_level null (when kind = staff_level) · sort_order.

**products**: id · salon_id · name · brand · hsn_code varchar(8) · price_paise · tax_rate_bp ·
barcode null · is_active · deleted_at · timestamps. Unique (salon_id, barcode) where not null.

### Clients
**clients**: id · salon_id · name · phone_e164 null · email · gender · birthday date ·
anniversary date · source client_source · referred_by_client_id null · notes text · tags text[] ·
marketing_consent bool default false · consent_updated_at · merged_into_id null ·
anonymised_at null · deleted_at · timestamps.
Unique (salon_id, phone_e164) where deleted_at is null and phone_e164 is not null.

**client_ledger** (dues): id · salon_id · client_id · bill_id null · entry ledger_entry ·
amount_paise bigint (positive = client owes more; negative = reduces dues) · note · created_by ·
created_at. Balance = sum(amount_paise). Insert-only.

### Appointments, blocks, queue
**appointments**: id · salon_id · branch_id · client_id · status appt_status · source
appt_source · starts_at · ends_at · notes · cancel_reason · manage_token_hash null ·
created_by null (null = online) · bill_id null · timestamps.

**appointment_services**: id · salon_id · appointment_id · service_id · variant_id null ·
staff_id · starts_at · ends_at · price_paise (quoted).

**blocked_times**: id · salon_id · branch_id · staff_id · starts_at · ends_at · reason ·
created_by.

**staff_busy_slots** (single source for double-booking protection): id · salon_id · staff_id ·
period tstzrange (`[start, end + buffer)`) · source ('appointment_service'|'block') ·
source_id uuid · is_active bool.
`EXCLUDE USING gist (staff_id WITH =, period WITH &&) WHERE (is_active)`. Rows are written in the
same transaction as the appointment/block and deactivated when it's cancelled, a no-show or
deleted.

**queue_entries**: id · salon_id · branch_id · business_date date · token_no int · client_id
null · display_name · requested_service_id null · requested_staff_id null · assigned_staff_id
null · status queue_status · joined_at · started_at · done_at · bill_id null.
Unique (branch_id, business_date, token_no).

### Billing
**bills**: id · salon_id · branch_id · doc_type · status bill_status · financial_year char(5)
('26-27') · doc_number varchar(16) null (set at finalise; check length ≤ 16 and
`^[A-Z]{3}/\d{2}-\d{2}/\d{5}$`) · client_id null · customer_name · customer_phone_e164 ·
customer_gstin null · place_of_supply_state char(2) · subtotal_paise · discount_paise ·
taxable_paise · cgst_paise · sgst_paise · igst_paise · round_off_paise (can be negative) ·
total_paise · paid_paise · due_paise · tip_paise · public_token_hash null · appointment_id null ·
queue_entry_id null · draft_payload jsonb (autosave) · cancel_reason · cancelled_by ·
cancelled_at · finalised_by · finalised_at · business_date date · created_by · timestamps.
Unique (salon_id, doc_type, financial_year, doc_number). Trigger: a finalised/cancelled bill's
amounts and lines are immutable (only the status → cancelled transition is allowed).

**bill_lines**: id · salon_id · bill_id · kind line_kind · service_id null · variant_id null ·
product_id null · name (snapshot) · code (SAC/HSN snapshot) · qty int ≥ 1 · unit_price_paise ·
line_discount_paise · bill_discount_share_paise · taxable_paise · tax_rate_bp · cgst_paise ·
sgst_paise · igst_paise · total_paise · price_overridden bool · sort_order.

**bill_line_staff**: bill_line_id · staff_id · salon_id · share_bp int (1–10000). PK
(bill_line_id, staff_id). Sum per line = 10000 (checked in the finalise transaction).

**payments**: id · salon_id · branch_id · bill_id null · client_id null · kind payment_kind ·
method pay_method · amount_paise > 0 · reference (UPI ref / card last 4) · reason (refunds) ·
received_by · business_date · created_at.

**tips**: id · salon_id · bill_id · staff_id · amount_paise > 0 · method pay_method.

**document_counters**: salon_id · doc_type · financial_year · last_number int. PK (salon_id,
doc_type, financial_year). Read with `SELECT … FOR UPDATE` inside the finalise transaction →
gap-free, race-safe.

### Cash, control, audit
**day_closings**: id · salon_id · branch_id · business_date · opening_cash_paise ·
cash_sales_paise · dues_collected_cash_paise · cash_refunds_paise · petty_expenses_paise ·
expected_cash_paise · counted_cash_paise · variance_paise · variance_reason · closed_by ·
closed_at · reviewed_by · reviewed_at · reopened_by · reopened_at.
Unique (branch_id, business_date).

**petty_expenses**: id · salon_id · branch_id · business_date · category (tea_snacks, supplies,
cleaning, transport, other) · amount_paise · note · paid_by · created_at.

**approval_requests**: id · salon_id · type approval_type · bill_id · requested_by · payload
jsonb (line, amount, reason) · status approval_status · decided_by · decided_at · expires_at
(created + 10 min).

**audit_logs**: id bigint identity · salon_id · actor_staff_id null · action (e.g.
`bill.finalise`, `bill.cancel`, `discount.approved`, `client.anonymise`; required for: bill finalise/cancel/refund, discount above limit and its approval, price override, dues write-off, day-end close/reopen, client merge/export/anonymise/import, staff and settings changes, PIN lockout) · entity · entity_id ·
before jsonb · after jsonb · ip inet null · created_at. Insert-only (no update/delete for any
role).

## 5. Key indexes (from real queries)
| Query | Index |
|-------|-------|
| Client search by name/phone digits | GIN `pg_trgm` on `clients(name)` and `clients(phone_e164)`, filtered by salon_id |
| Calendar day by stylist | `appointment_services(salon_id, staff_id, starts_at)`; `appointments(salon_id, branch_id, starts_at)` |
| Availability | gist index from the exclusion constraint on `staff_busy_slots` |
| Queue board | `queue_entries(branch_id, business_date, status)` |
| Bills list / reports | `bills(salon_id, business_date)`, `bills(salon_id, client_id)`, `bills(salon_id, status, finalised_at)` |
| Staff report | `bill_line_staff(staff_id)`, `bill_lines(bill_id)` |
| Day-end | `payments(branch_id, business_date, method)` |
| Dues | `client_ledger(salon_id, client_id)` |
| Audit | `audit_logs(salon_id, created_at desc)` |
| Public links | unique on `bills(public_token_hash)`, `appointments(manage_token_hash)` |

## 6. Ownership, RLS and Realtime
- SQL helpers (security definer, stable): `app.current_staff()` → (staff_id, salon_id, role) for
  `auth.uid()`.
- **RLS enabled on every table; no policy = no access.** Policies apply to the browser path only
  (see ARCHITECTURE §3):
  - Default `select`: `salon_id = app.current_staff().salon_id` and role in (owner,
    receptionist).
  - Stylists: `select` on `appointments` / `appointment_services` / `queue_entries` only where
    they're the assigned staff; no access to `clients`, `bills`, `payments`, `client_ledger` or
    `audit_logs`.
  - Owner-only `select`: `bills`, `payments`, `day_closings`, `approval_requests` (for the live
    dashboard and approvals).
  - No `insert`/`update`/`delete` policies for the browser on any business table (all writes
    go through server actions).
  - Storage: `logos` bucket public read, owner write; `staff-photos` private, salon-scoped.
- **Realtime publication:** `appointments`, `appointment_services`, `queue_entries`,
  `approval_requests`, `bills` (owner dashboard). Nothing else.
- Integration test: a user of salon A gets zero rows from salon B for every table; a stylist
  gets zero rows from `clients`.

## 7. Sensitive data
- Phones, names, notes (allergies count as health data). They're never logged to Sentry; client
  phones are masked for stylists in server responses (`lib/phone.ts` → `maskPhone`).
- Anonymise: name → "Deleted client", phone/email/birthday/notes → null, `anonymised_at` set;
  bills keep only the snapshot `customer_name` replaced by "Deleted client".
- PINs: hashed (argon2/bcrypt). Public tokens: 32+ random bytes, stored as SHA-256 hashes.

## 8. Migrations and seed
- `pnpm db:generate` creates migrations from the Drizzle schema; RLS, exclusion constraints,
  triggers and extensions go in hand-written SQL migrations. All are committed.
- Never edit an applied migration; add a new one. Never change structure in the Supabase
  dashboard.
- Production migrations: `pnpm db:migrate:prod`, run by the owner, **before** deploying the code
  that needs them.
- Seed (`salon-dev` only): 1 unisex salon (regular GST, inclusive prices), owner, receptionist,
  3 stylists (junior/senior/expert) with Auth logins, ~20 services (5%, SAC 999721) with
  variants, 5 products with HSN, 25 clients (Indian names, +91), 2 weeks of past appointments
  and bills for reports. Re-runnable (it wipes the seed salon first).

## 9. Backup and recovery
- Production on a paid Supabase plan with daily backups; point-in-time recovery when revenue
  justifies it.
- Quarterly drill: restore the latest prod backup into a scratch project, run the smoke tests,
  record it in MEMORY.md.
- Exports: owners can export sales and clients to Excel anytime (data portability).
