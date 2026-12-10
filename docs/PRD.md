# PRD: Salon Management App (India)

> **PRD = what we're building and why.** Source of truth for scope. If code and this file
> disagree, this file wins until it's changed on purpose (and logged in DECISIONS.md).
> Defaults marked **[DEFAULT]** are decided for the MVP; revisit them with pilot-salon feedback.
> Items marked **[CA]** need the salon's CA to confirm before go-live; build them as described.

---

## 1. Problem

Indian salons, mostly single-outlet unisex salons with 2–15 staff, run on paper registers,
Excel or clunky billing software. As a result:
- Walk-in billing at a busy counter is slow, so bills get skipped and cash leaks.
- Owners can't see the day's numbers unless they're physically present.
- Discounts, cash and staff behaviour are hard to control.
- GST billing and month-end CA reporting are manual and error-prone.
- Client history lives in stylists' heads (and leaves with them).
- Appointments live in a notebook or WhatsApp chats, so double-bookings and no-shows happen.

## 2. Value proposition

One fast, phone-friendly app that runs the counter (walk-ins, bookings, billing), gives the owner
live numbers and control from anywhere, and produces GST-correct bills and CA-ready reports.

## 3. Target users

| Persona | Context | What they need |
|---------|---------|----------------|
| **Owner** | Often not at the counter; checks the phone between tasks | Live sales, cash control, approvals, staff performance, GST reports |
| **Receptionist / manager** | Busy counter, shared tablet or phone, interruptions | Bill a walk-in in < 30 s, find a client by phone digits, manage the queue and calendar |
| **Stylist** | Hands busy, sees the phone between clients | Own schedule, next client, client notes (allergies, colour formula), own sales and tips |
| **Customer** | On WhatsApp/Instagram, budget Android, patchy 4G | Book in under a minute without an account; get the bill on WhatsApp |

## 4. Product principles

1. **Walk-in first.** A walk-in bill must take under 30 seconds. **[DEFAULT: designed for
   walk-in-heavy salons]**
2. **Billing is the hook.** A salon can go live using only billing (TASKS Phase 5 milestone).
3. **WhatsApp is the channel.** The MVP uses free `wa.me` click-to-chat links; the paid API
   comes later.
4. **The owner isn't at the counter.** Controls (approvals, audit trail, day-end) are core, not
   extras.
5. **Cheap phones, patchy internet.** Fast, light, installable, resilient to dropped
   connections.
6. **Tax is data, not code.** Rates and codes are editable; the salon's CA confirms them.

## 5. Roles and permissions

✔ = allowed · own = only their own records · — = not allowed

| Capability | Owner | Receptionist | Stylist |
|------------|:-----:|:------------:|:-------:|
| Salon settings, tax setup, catalogue edit | ✔ | — | — |
| Staff create/edit/deactivate | ✔ | — | — |
| View catalogue | ✔ | ✔ | ✔ |
| Create bills | ✔ | ✔ | — |
| Discount within the receptionist limit | ✔ | ✔ | — |
| Discount above the limit, price override | ✔ | needs owner approval | — |
| Cancel a bill, refund, write off dues | ✔ | — | — |
| Collect dues | ✔ | ✔ | — |
| Clients: full view incl. phone, search by phone | ✔ | ✔ | — |
| Clients: name, notes, history (phone masked) | ✔ | ✔ | own clients |
| Client import, export, merge, anonymise | ✔ | — | — |
| Appointments + queue: manage all | ✔ | ✔ | own (status updates only) |
| Day-end: count + close | ✔ | ✔ | — |
| Day-end: review, reopen | ✔ | — | — |
| Dashboard | full | front-desk view | own view |
| Reports, audit log | ✔ | — | — |

Customers (no login) can book, reschedule and cancel their own booking via a private link, and
view their own bill via a private link.

## 6. Core user journeys

**J1. Walk-in bill (most important):** Receptionist taps **New bill** → types the last 4 digits
of the phone → picks the client (or quick-adds name + phone, or skips) → taps a service → the
variant is preselected by stylist level → picks the stylist → **Pay** → Cash/UPI → **Finalise**
→ prints or sends on WhatsApp. **< 30 s.**

**J2. Busy-day walk-in queue:** Client arrives → added to the queue with a token and estimated
wait → stylist frees up → **Start** → **Done** → **Create bill** prefilled → J1 payment
steps.

**J3. Phone booking:** Receptionist opens the calendar → picks a free slot for a stylist →
client + services → saved; everyone sees it live → day before: one-tap WhatsApp reminder.

**J4. Online booking:** Customer opens the link from Instagram/Google/QR → service →
stylist/any → date → slot → name + phone → confirmed + WhatsApp link → appears live on the
salon calendar with a toast.

**J5. Appointment to bill:** Client arrives → **Check in** → stylist marks in service →
completed → **Create bill** prefilled → payment.

**J6. Discount approval:** Receptionist gives 25% (limit 10%) → approval required → owner
enters PIN on the device, or approves from their phone (live) → bill continues; audit-logged.

**J7. Part payment:** Total ₹3,000, client pays ₹2,000 → ₹1,000 due on the client → shown on
the next visit → collected → ledger cleared.

**J8. Day-end:** Front desk enters the counted cash → system shows expected cash, cash sales,
dues collected, refunds and petty expenses → variance + reason → close → owner reviews on their
phone.

**J9. Owner check-in:** Owner opens the app on their phone → today's sales vs last week, payment
split, queue/appointments, pending approvals, cash variance.

**J10. Month-end:** Owner exports the GST report → sends it to the CA.

## 7. Functional requirements (MVP)

### 7.1 Onboarding and settings
- Wizard (< 10 min on a phone): name, slug, address, state, phone, logo; salon type
  (men/women/unisex) → import an editable Indian service-menu template; tax setup; working hours
  and holidays; UPI ID.
- Tax setup: GST registration type `regular` / `composition` / `unregistered` (plain-language
  help); GSTIN (15-char format + checksum; required for regular/composition); prices include GST
  (default **yes**).
- Settings: all of the above, plus slot interval (15/30), booking buffer (0–30 min),
  receptionist discount limit (% and ₹), bill footer/terms, printer format (58mm/80mm/A4),
  online-booking settings (§7.7).

### 7.2 Catalogue
- Categories (ordered). Services: name, category, gender tag, duration, SAC (default `999721`),
  GST rate (default **5%**), base price, online-bookable flag, active flag.
- **Price variants**: by hair length (Short/Medium/Long), by stylist level
  (Junior/Senior/Expert), or custom. Each variant has a price and an optional duration override.
- Retail products (sale only, no stock): name, brand, HSN, price, GST rate (set by the owner/CA),
  optional barcode.
- Soft delete; changes audit-logged.

### 7.3 Staff
- Name, phone, email, role, level, calendar colour, photo, active flag.
- Login via invite (email + a WhatsApp-shareable invite link). Deactivation blocks login at
  once.
- Skills (services they can perform), weekly shifts with break and weekly off, leave dates.
- Owner sets a 4–6 digit **approval PIN**.

### 7.4 Clients
- Name, phone (unique per salon), email, gender, birthday, anniversary, source (+ referrer),
  notes, tags, marketing consent (default off).
- Instant search by name or any part of the phone number.
- Profile: visit history, total spent, average bill, last visit, favourite stylist, upcoming
  bookings, dues balance.
- Stylists see masked phones (`+91 98XXX XX210`), can't search by phone, export or bulk-list.
- Quick-add (name + phone). Duplicate phone → open the existing client. Merge duplicates (owner).
- CSV/Excel import with column mapping, preview and error report.
- DPDP: export one client's data; anonymise on request (bills stay intact).

### 7.5 Billing / POS
- Client optional ("Walk-in customer"). Lines: services (variant) and products; staff per line,
  optionally split between 2 staff by %.
- Discounts per line or on the whole bill (₹ or %). Above the limit → owner approval (PIN on the
  device or remote approval). Price override needs permission. Both audit-logged.
- Tips per stylist, shown separately; not part of the taxable value **[CA]**.
- Draft autosave; a bill in progress survives a refresh or network loss.
- Tax (see §9), document type from the registration type, number series per type.
- Payments: cash (change due), UPI, card, split. UPI QR for the exact amount (manual
  confirmation). Part payment → dues.
- Finalised bills are read-only. Cancel (owner, with reason, number kept). Refund recorded
  against the bill (method + reason).
- Output: 58mm / 80mm / A4 print; PDF; WhatsApp link to a public read-only bill page.
- Day-end closing per §6 J8; one close per business day; reopen = owner + audit.

### 7.6 Appointments and walk-in queue
- Calendar: day view by stylist columns + week view; mobile: one stylist at a time.
- Create (multi-service, stylist per service or "any"), reschedule, cancel (reason), no-show,
  block time.
- Status flow: `booked → confirmed → checked_in → in_service → completed`; `cancelled` and
  `no_show` from booked/confirmed.
- No double-booking (database-enforced).
- Queue board: token, requested service/stylist, estimated wait, who's free;
  `waiting → in_service → done | left`.
- Create bill from an appointment or queue entry (prefilled).
- Live updates across devices. "Tomorrow" list with one-tap WhatsApp reminders.

### 7.7 Online booking
- Public page `/book/<slug>`: services (variants, starting prices) → stylist or any → date →
  slot → name + phone → confirm. < 60 s, fast on 4G.
- Client matched by phone or created (source: online). Confirmation: .ics, directions,
  "send to WhatsApp".
- Private manage link: cancel/reschedule within the notice period.
- Settings: on/off, days ahead, bookable services/staff, auto-confirm vs front-desk confirm,
  minimum notice.
- Marketing kit: booking link, printable A5 QR poster, Instagram/Google Business text.
- Abuse limits: rate limit per phone/IP, honeypot, max active future bookings per phone.

### 7.8 Dashboard and reports
- Dashboards per role, as in §6 J9; live.
- Reports (date range, Excel/CSV export): sales register; staff performance (services,
  products, tips, clients, average bill); **monthly GST report for the CA** (document register
  per series, tax by rate, SAC/HSN summary, B2B bills, cancelled docs); day-end history and petty
  expenses; dues; clients (new vs returning, by source, inactive 45/60/90 days with a WhatsApp
  win-back link for consented clients); discounts and overrides; audit log.

## 8. Pages / screens

Staff app: Login · Set password · Onboarding · Dashboard · **POS (New bill)** · Bills list ·
Bill view · Print · Queue board · Calendar · Appointment form · Clients list/search · Client
profile · Client import · Services · Products · Staff list · Staff profile · Day-end ·
Reports (sales, staff, GST, dues, clients, discounts) · Audit log · Settings · Marketing kit.
Public: Booking wizard · Booking confirmed · Manage booking · Public bill.

## 9. Tax and money rules

- Money in integer paise. Display in en-IN format (₹1,23,456.00).
- **Services default to 5% GST, SAC 999721** (beauty and physical well-being services, without
  ITC; in force since 22 Sep 2025). **Products: rate and HSN per product** (many hair-care items
  are 5%; hair dye and skin-care cosmetics may be 18%). All rates are editable; the CA confirms
  them.
- Document by registration type: regular → **Tax Invoice**; composition → **Bill of Supply**
  (no GST charged or shown); unregistered → **Receipt**.
- Intra-state: CGST + SGST (each half the rate). Inter-state B2B (customer GSTIN from another
  state): IGST.
- Line calculation (in `lib/gst.ts`; **[CA]**):
  - Exclusive: taxable = price; CGST = SGST = round_half_up(taxable × rate / 2).
  - Inclusive: taxable = round_half_up(price × 100 / (100 + rate)); CGST = SGST as above; if
    taxable + CGST + SGST ≠ price, adjust taxable by the difference, so the customer pays the
    menu price exactly.
  - A bill-level discount is spread across lines in proportion to line value (last line takes
    the remainder) **before** tax.
  - Bill total rounded to the nearest rupee with a visible round-off line.
- Document numbers: `INV|BOS|RCT/<yy-yy>/<5 digits>` (e.g. `INV/26-27/00001`), ≤ 16 chars,
  consecutive, unique per salon + type + financial year (1 Apr – 31 Mar), never reused; a
  cancelled doc keeps its number.

## 10. Non-functional requirements

| Area | Requirement |
|------|-------------|
| Speed | Walk-in bill < 30 s; client search < 200 ms; POS and booking page Lighthouse mobile performance ≥ 90 |
| Devices | Works at 360px on budget Android (Chrome), tablets, desktop; installable PWA |
| Network | Clear errors; retry; drafts never lost; works on slow 4G |
| Live | Changes visible on other devices within ~2 s |
| Security | Server-side authorization on every action; salon isolation; RLS on browser-reachable data; secrets server-only (see SECURITY.md) |
| Privacy | DPDP: consent, export, anonymise; data hosted in India (Mumbai) |
| Reliability | Paid database plan with daily backups in production; restore tested |
| Localisation | IST, DD/MM/YYYY, 12-hour time, ₹; all strings via next-intl (Hindi later) |
| Accessibility | WCAG 2.1 AA basics (see DESIGN.md) |
| Audit | Sensitive actions logged and immutable |

## 11. Loading, empty and error states
Every list, form and page has all three. Empty states tell the user the next action ("No
clients yet: import from Excel or add one"). Errors say what happened and what to do, and keep
the user's input.

## 12. Integrations (MVP)
Supabase (Postgres, Auth, Realtime, Storage) · WhatsApp `wa.me` links (no API) · UPI deep link
`upi://pay` + QR · Google Maps link · .ics calendar file. No payment gateway, SMS or WhatsApp
API in the MVP.

## 13. Out of scope (MVP)
Packages, memberships and wallet · WhatsApp Business API · commissions and attendance ·
inventory and consumables · loyalty, referrals and reviews · Razorpay deposits and payment links ·
customer login/app · multi-branch UI (modelled in data, not built) · Hindi UI · marketing
campaigns · SaaS self-signup and subscriptions · dark mode · offline billing (beyond draft
autosave) · credit notes (refunds are recorded instead).

## 14. Success criteria

**MVP is done when** a pilot salon can, for 2 consecutive weeks, without help:
1. Complete J1–J10 on its own devices.
2. Bill every walk-in in the app (bill count matches the register).
3. Close every day with the cash variance explained.
4. Export a month's GST report that its CA accepts.

**Pilot metrics:** median walk-in bill time < 30 s · ≥ 70% of bills with a client phone ·
0 double-bookings · 0 numbering gaps · day-end closed on ≥ 90% of days · owner opens the
dashboard ≥ 5 days/week.

## 15. Decided defaults and CA checks
- Receptionist discount limit applies to the whole bill (services and products together).
  **[DEFAULT]**
- Tips: recorded per stylist, outside the taxable value, shown separately. **[CA]**
- Rounding rule in §9. **[CA]**
- SaaS pricing: decided after the pilot (not part of the MVP).
