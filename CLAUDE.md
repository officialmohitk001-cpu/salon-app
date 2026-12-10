# CLAUDE.md — Salon Management Web App (India MVP)

## Who you're working with
- The founder is **non-technical**. Explain every step in plain English, one step at a time.
- Before running anything that needs an account, a key or a payment (Supabase, Vercel, WhatsApp BSP, Razorpay), stop and tell the founder exactly what to click and what to paste back.
- Never ask the founder to edit code by hand. You make the changes, then tell them how to check the result in the browser.
- At the end of every task, give a short summary: what changed, how to test it, and what's next.

## What we're building
A web app that lets Indian salons (3–15 chairs) **book appointments, run the staff calendar, keep client records, issue GST bills, and send WhatsApp reminders with an AI booking assistant.**
- The full product spec is in `docs/PRD.md`. Read it before starting any feature.
- Version 1 scope ONLY: appointments + staff calendar, client records, billing/GST invoices, simple prepaid packages, simple staff commission (% per service), WhatsApp reminders, AI WhatsApp booking assistant (approval mode), basic reports.
- NOT in version 1: inventory, payroll, loyalty, marketplace, multi-branch dashboard, voice AI, bulk campaigns. Don't build these even if they seem easy.

## Tech stack (don't change without asking)
- **Next.js (App Router) + TypeScript (strict)**, installable as a PWA
- **Tailwind CSS + shadcn/ui** for UI
- **Supabase**: Postgres, Auth (phone OTP), Storage (invoice PDFs), Row Level Security
- **Vercel** hosting (India/Singapore region)
- **WhatsApp**: official Cloud API through an Indian BSP (Gupshup / AiSensy / Interakt). Never use unofficial WhatsApp Web automation.
- **Payments**: Razorpay payment links / UPI
- **AI**: Anthropic Claude API with tool calls (check slots, propose booking). No model training.
- **Tests**: Vitest (unit), Playwright (key flows)
- Package manager: **pnpm**

## Commands
- `pnpm dev`: run locally at http://localhost:3000
- `pnpm build`: production build (must pass before you say a task is done)
- `pnpm lint` and `pnpm typecheck`: must pass with zero errors
- `pnpm test`: unit tests; `pnpm test:e2e`: Playwright
- `supabase start`: local database; `supabase db reset`: re-apply migrations + seed
- Keep these scripts in `package.json` working.

## Project structure
```
app/                 Next.js routes (app)/ = staff app, book/[salonSlug]/ = public booking page
components/          UI components (shadcn in components/ui)
lib/                 business logic: gst.ts, invoices.ts, slots.ts, whatsapp/, ai/
supabase/migrations/ SQL migrations (never edit an applied migration; add a new one)
supabase/seed.sql    demo salon with services, staff, clients, appointments
docs/PRD.md          product spec
docs/DECISIONS.md    short log of decisions you made and why
```

## Non-negotiable rules

### Multi-tenant data safety
- Every table has `salon_id`. **Row Level Security is ON for every table.** A user can only read or write rows of their own salon.
- Never use the Supabase service-role key in the browser. Server-only code goes in route handlers / server actions.
- Every new table needs: RLS policies + a test proving salon A cannot see salon B's data.

### Roles
- `owner`: everything. `receptionist`: book, bill, clients; no price edits, no deleting bills, no salon revenue reports. `stylist`: own schedule, client notes, own commission only.
- Enforce roles on the server and in RLS, not only by hiding buttons.

### Money, time and phone numbers
- Store money as **integer paise** (`bigint`). Never floats. Format as ₹ with Indian grouping (₹1,25,000).
- Store times in UTC; display in **Asia/Kolkata**.
- Store phones in E.164 (`+91XXXXXXXXXX`). Client mobile is unique per salon.

### GST and invoices
- Tax rate is set **per service/product**. Never hard-code it.
- Defaults: services **5% GST, no ITC** (since 22 Sep 2025), SAC 999721 / 999722 / 999729. Products: rate + HSN per product (most cosmetics 18%).
- Salons may be in **"No GST" mode** (unregistered): issue a bill of supply, no tax lines.
- Intra-state: split into CGST + SGST equally.
- Invoice numbers: sequential per salon per financial year (Apr–Mar), **no gaps**, generated in a DB transaction.
- Bills are never deleted. Cancelling creates a credit note.
- All GST math lives in `lib/gst.ts` with unit tests for inclusive and exclusive pricing and rounding.

### Calendar
- Double-booking a staff member must be impossible, even with two receptionists booking at once. Use a DB constraint (exclusion constraint on staff + time range), not only a UI check.
- Respect working hours, breaks, leave and service buffer time.

### WhatsApp and AI
- Only send to clients with recorded WhatsApp consent. Handle STOP/opt-out.
- Reminders, confirmations and bills use **utility** templates; nudges and review requests use **marketing** templates. Log every message with its cost.
- The AI assistant only answers from the salon's own services, prices and live slots. It never invents prices or offers discounts.
- **Approval mode is the default:** the AI proposes, a human approves. Log every AI action.
- Hand over to a human when unsure, when the client is upset, or for price negotiation.
- In development, use a fake WhatsApp sender that logs to the console. Never message real numbers from dev.

### Privacy (DPDP Act 2023)
- Collect only what the PRD lists. No client data in logs, analytics or error reports.
- Secrets only in `.env.local` (never committed). Keep `.env.example` up to date.

## How to work
1. **Plan first.** For any feature, write a short plan (files, tables, steps) and wait for the founder's OK before coding.
2. Build in small slices that run end to end. Commit after each working slice with a clear message.
3. Write tests for business logic (GST, invoices, slots, permissions) before or alongside the code.
4. Run `pnpm lint && pnpm typecheck && pnpm test && pnpm build` before saying "done".
5. Mobile-first UI: test at 375px width and on a laptop. Big tap targets; the calendar must stay fast.
6. UI text in simple English, ready for Hindi later: keep all strings in one place (`lib/i18n`).
7. When you make a non-obvious choice, add one line to `docs/DECISIONS.md`.
8. If a request conflicts with this file or the PRD, say so and ask; don't silently pick one.

## Build order (phases)
1. Project setup, database schema + RLS, phone OTP login, salon onboarding (salon details, GSTIN, services, staff, hours)
2. Clients (list, profile, import CSV) + calendar (day/week, create/move/cancel, walk-ins, no-show)
3. Billing: checkout, GST invoice PDF, payments (cash/UPI/card/package), credit notes, daily closing report
4. Public booking page + Razorpay UPI deposits
5. WhatsApp: BSP connection, templates, confirmations, reminders, bills, shared inbox
6. AI booking assistant (approval mode) + "₹ recovered" dashboard
7. Reports + pilot polish

Finish and demo each phase before starting the next.
