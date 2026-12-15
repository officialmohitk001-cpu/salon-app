# Salon Booking

A simple, mobile-first booking book for solo salon owners in India. It replaces the paper notebook and scattered WhatsApp chats: the owner adds, sees, moves and cancels appointments in seconds, and customers can book themselves online, confirm by email, and later change or cancel with the same email link.

**Live demo (test data only):** https://salon-app-six-neon.vercel.app (branch `main`; the `dev` branch is at https://salon-app-git-dev-moku4.vercel.app). Both use the same TEST database.
Create an account, set up a salon, then share its booking link from **Settings**.

> College project. It runs on a TEST database with fake data. It is not yet used by real salons.

---

## Features

**For the salon owner** (sign in with email and password)
- **Salon setup:** salon name, address, phone and logo; services (length and optional price in ₹); opening hours with an optional daily break; holidays and days off.
- **Customers:** add, edit and live search by name, any part of the mobile number, or email. A warning appears when two customers share a phone, which is common for families.
- **Customer visit history:** tap a customer to see every booking (Came, Didn't come, Cancelled, Upcoming, Not marked), totals and the last visit date, and start a new booking with that customer already picked.
- **New booking in under 30 seconds:** customer search or new customer inline, service buttons (the length fills in), Today/Tomorrow, time buttons every 30 minutes (taken times marked "booked") in 12-hour format. **Clash warning** with "Book anyway".
- **Today and upcoming (List):** the next 8 days grouped by day (Indian time), in time order. Past bookings not yet marked show "Mark visit"; bookings the customer cancelled stay visible, greyed.
- **Day calendar (Day):** one day as a timeline like a calendar app: bookings as blocks sized by length, overlaps side by side, break and closed hours shaded, a red "now" line, and a Quiet / Busy / Packed bar showing how full the day is. Swipe or use the arrows for other days.
- **Came / Didn't come:** once a booking has started, mark whether the customer came (with undo). Labels show on the list, calendar and customer history.
- **Move or cancel** with a confirm step. A **history** records every change ("Moved from 10:30 AM to 2:00 PM"), written by the database itself.
- **WhatsApp confirmation:** one tap opens WhatsApp with a ready message (free click-to-chat link; the owner presses send).
- **Consent and deletion (India's DPDP Act):** consent is recorded with a date; "Erase personal details" wipes name, mobile, email and note for good, while keeping the booking times.
- **Install on phone:** add to the home screen; opens full screen like an app.

**For customers** (no sign-in)
- **Public booking page** per salon (`/book/<salon-link>`) with the salon's logo, and the address and a Call button if the owner switches them on: pick a service, a day in the next 7 days, and a free time (every 30 minutes, grouped Morning / Afternoon / Evening). Only free times inside opening hours are shown (not during the break, not on days off, at least 1 hour ahead), never other customers' details.
- **Email confirmation:** the booking is confirmed only after the customer taps the link in the email. Unconfirmed requests are deleted after 30 minutes.
- **Change or cancel:** after confirming, the same email link opens "Your booking": change the time (at most twice) or cancel, up to 2 hours before. The owner sees "Moved by customer" / "Cancelled by customer".

---

## Tech stack

| Part | Choice |
|---|---|
| App | Next.js 16 (App Router, Server Actions), React 19, TypeScript (strict) |
| Design | Tailwind CSS 4, mobile-first, large tap targets |
| Database and sign-in | Supabase (PostgreSQL, Mumbai region), Row-Level Security |
| Hosting | Vercel |
| Email | Resend (web API, no extra library) |
| WhatsApp | Free `wa.me` click-to-chat links |
| Tests | Vitest |

Runtime libraries: `next`, `react`, `@supabase/supabase-js`, `@supabase/ssr`. Nothing else.

---

## How privacy is protected

The rules are enforced **in the database**, not only hidden on screen.

- **Every row belongs to one salon** (`account_id`). Row-Level Security on every table checks that the signed-in person is a member of that salon before any read or write.
- **Links between tables include the salon,** so a booking in salon A can never point to a customer, service or branch of salon B.
- **The public booking page cannot read any table.** It uses locked-down database functions that return only the salon name, services, opening hours and *busy times* (no names or phone numbers).
- **Booking requests and customer moves** are checked again in the database by one shared rule: valid time step, within the booking window, inside opening hours, not in the break or on a day off, still free (two people can't take the same time; a booking marked "came" stays busy), and spam caps (10 waiting per salon, 20 per hour, 3 per phone or email per day).
- **Email links** hold a long random secret, stored only as a SHA-256 hash. Confirming works once and within 30 minutes; after that the same link only manages that one booking (no customer details shown), through server-only database actions that re-check every rule. Only the server may create requests, so the secret reaches the customer only by email.
- **No personal data is kept before confirmation:** waiting requests live in a private table and are deleted every 10 minutes by a database job.
- **Who created a booking and when** is set by the database and can't be faked.
- **Erased customers stay erased:** the database refuses to write their details back.
- **Secrets** (`SUPABASE_SECRET_KEY`, `RESEND_API_KEY`) live only in `.env.local` and Vercel's server settings, never in Git or the browser.

---

## Project structure

```
src/
  app/                      Pages and server actions
    page.tsx                Home: bookings list, with day-view.tsx (calendar) and swipe-days.tsx
    login/ signup/ setup/   Sign-in and salon setup
    customers/ services/    Customers and services
    customers/[id]/         Customer visit history
    bookings/new/           New booking (with clash warning)
    bookings/[id]/          Came / didn't come, move, cancel, history, WhatsApp
    settings/               Opening hours and booking link
    book/[slug]/            Public booking page (no sign-in)
    book/confirm/[token]/   Email confirmation, then the customer's change / cancel page
    manifest.ts             Install-on-phone description
  components/               Shared form, confirm and WhatsApp buttons
  lib/                      Dates (Indian time), clash rule, calendar layout, free times, validation, email, WhatsApp
  proxy.ts                  Keeps sign-in fresh; routes signed-out visitors
supabase/migrations/        Numbered database changes (0001–0015)
tests/unit/                 Unit tests (logic)
tests/privacy/              Privacy tests against the TEST database
scripts/                    Database connection check and migration runner
```

Database changes, in order:

| File | What it does |
|---|---|
| `0001_tables.sql` | Tables: salons, members, branches, services, customers, bookings, booking history |
| `0002_privacy.sql` | Row-Level Security on every table; automatic booking history |
| `0003`, `0004` | Booking creator and time set by the database (security review fixes) |
| `0005_create_salon.sql` | Safe "create my salon" action (one salon per owner) |
| `0006`, `0007` | Opening hours, public link name, customer email |
| `0008_public_booking.sql` | Public actions: salon info, busy times, booking requests |
| `0009`, `0010` | Email confirmation, private requests table, caps, auto-delete job |
| `0011_server_only_requests.sql` | Only the server may create requests (security review fix) |
| `0012_erase_customer.sql` | Erased customers can't be restored |
| `0013_logo_breaks_holidays.sql` | Logo storage (only the owner can change it), daily break, holidays, 1-hour notice for online bookings |
| `0014_contact_switches.sql` | Owner switches for showing the address and Call button to visitors |
| `0015_customer_manage.sql` | Customers change or cancel through their email link; one shared online time check; "came" stays busy online |

---

## Testing

```powershell
npm run check
```

This runs everything that must pass before any change is saved:

1. **Lint** (ESLint) and **type-check** (TypeScript strict)
2. **Unit tests** (`npm test`, 102 tests): Indian time and midnight edge cases, clash rule, calendar lanes and busy share, visit totals, free-time calculation, form validation, phone and ₹ parsing, email and WhatsApp wording, safe link building
3. **Privacy tests** (`npm run test:privacy`, 88 tests): two fake salons on the TEST database; salon A tries to read, add, change and delete salon B's data and must fail every time. They also cover the public booking page, email confirmation, spam caps, erasing, and the customer's change / cancel link (wrong links, other bookings, 2-hour and 2-change limits).
4. **Build**

The privacy tests refuse to run against any database except TEST.

---

## Run it on your own computer

Requirements: Node.js 24 LTS, npm, Git, a free Supabase project and (for email) a free Resend account.

```powershell
git clone https://github.com/officialmohitk001-cpu/salon-app.git
```
```powershell
cd salon-app
```
```powershell
npm install
```

1. Copy `.env.example` to `.env.local` and fill in the values from Supabase (Project URL, publishable key, secret key, Session pooler database address) and Resend (API key).
2. In `scripts/test-database.mts`, set `TEST_PROJECT_REF` to your own Supabase project's reference (the part before `.supabase.co`).
3. In Supabase: Authentication → Email → turn **Confirm email** off (test only).
4. Apply the database changes (this also runs the privacy tests):

```powershell
npm run db:push
```

5. Start the app and open http://localhost:3000:

```powershell
npm run dev
```

---

## Limits and next steps

- **Test only:** real use needs a separate LIVE database, paid hosting and database plans, backups, an email domain, and legal advice under the DPDP Act.
- **Email:** without a verified domain, Resend delivers only to the account owner's own address.
- **Spam:** a free bot check (Cloudflare Turnstile) should be added before public use.
- **No alerts:** the owner sees customer changes in the list, but gets no notification.
- **Later (not built on purpose):** staff logins, multiple branches on screen, reminders, payments and GST, offline mode, reports, other languages.

---

Built step by step with Claude Code as an AI pair programmer. Every step was planned first, tested on the computer and checked on a phone before being saved.
