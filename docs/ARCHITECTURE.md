# Architecture

> **Architecture = how we build it.** The simplest reliable design for the MVP; scale-later notes
> are marked **[LATER]**. Changes need an ADR in DECISIONS.md.

## 1. Stack (and why)

| Layer | Choice | Why |
|-------|--------|-----|
| App | Next.js (App Router, latest stable), TypeScript strict | One full-stack app; server actions remove the need for a separate API server (ADR-002) |
| UI | Tailwind CSS + shadcn/ui, lucide icons | Fast, consistent, accessible primitives that we own the code of |
| Data | Supabase Postgres, region Mumbai `ap-south-1` | Managed Postgres in India + Auth + Realtime + Storage in one (ADR-001) |
| ORM / migrations | Drizzle ORM + drizzle-kit | Typed SQL, plain migrations, works with Supabase |
| Auth | Supabase Auth via `@supabase/ssr` | Cookie sessions in Next.js; invites; phone OTP later |
| Live updates | Supabase Realtime (Postgres changes) | No extra infrastructure |
| Files | Supabase Storage | Logo (public bucket), staff photos (private bucket) |
| Validation | Zod | One schema for forms and server |
| i18n | next-intl | Hindi later without a rewrite |
| PDF | Server-rendered print page → PDF (e.g. `@react-pdf/renderer` or headless print), chosen in TASK-039 with an ADR | Bills as PDF |
| Excel | `exceljs` | CA-friendly exports |
| Tests | Vitest (unit/integration), Playwright (e2e) | Standard, fast |
| Hosting | Vercel (functions in Mumbai `bom1`) | Previews per branch, zero-ops |
| Monitoring | Sentry + uptime check | Errors and availability |
| Package manager | pnpm | Fast, strict |

## 2. High-level flow

```
Browser (staff app / public pages)
   │  forms, buttons                       ▲ live changes (Realtime, RLS-filtered)
   ▼                                       │
Next.js Server Components & Server Actions ── Supabase Realtime
   │  1. getSession()  2. requirePermission()  3. Zod validate
   │  4. scoped DB access (salon_id)  5. audit log  6. revalidate
   ▼
Drizzle ──► Supabase Postgres (Mumbai)   Supabase Auth · Storage
```

- **Reads:** Server Components call query functions in `src/server/<module>/queries.ts`.
- **Writes:** client forms call server actions in `src/server/<module>/actions.ts`.
- **Live:** the browser subscribes to Realtime only for tables listed in DATABASE.md §6; on an
  event it refetches via the server (events trigger refreshes; they aren't the source of
  truth).

## 3. Security boundaries (summary; full rules in SECURITY.md)

- **Server data path:** Drizzle connects with a privileged database role that **bypasses RLS**.
  Therefore **every** server query goes through the `scoped(ctx)` helper, which injects
  `salon_id` (and the stylist's `staff_id` where relevant), and every action calls
  `requirePermission(ctx, 'capability')` first. A lint/test guard checks that no module imports
  the raw `db` outside `src/server/_core/`.
- **Browser data path:** the browser uses the Supabase anon key + the user's session; it only
  does Auth, Realtime subscriptions and Storage uploads. RLS (deny by default) protects this
  path.
- **Service-role key:** only in `src/lib/supabase/admin.ts`, used for staff invites, public
  booking and the public bill lookup. Never imported by client code (enforced by the
  `server-only` package).
- **Public pages** take only long random tokens (stored hashed) or the salon slug, and return
  minimal data.

## 4. Folder structure

```
src/
├── app/                         # routes only: thin pages that call server/ and components/
│   ├── (auth)/                  # login, set-password, auth/callback
│   ├── (app)/                   # authenticated staff app, role-aware layout
│   │   ├── dashboard/ pos/ bills/ queue/ appointments/ clients/ catalogue/
│   │   ├── staff/ day-end/ reports/ audit/ settings/ onboarding/
│   ├── book/[salonSlug]/        # public booking, confirmed, manage/[token]
│   ├── i/[token]/               # public bill
│   └── api/                     # only: bill PDF, .ics, health check
├── components/
│   ├── ui/                      # shadcn primitives (generated)
│   ├── shared/                  # MoneyInput, PhoneInput, Money, EmptyState, ErrorState, ...
│   └── <module>/                # module components (pos/, queue/, calendar/, ...)
├── server/
│   ├── _core/                   # db (Drizzle), scoped(), session, permissions, audit, errors
│   └── <module>/                # queries.ts, actions.ts, schemas.ts (Zod)
├── lib/                         # pure logic, no DB: money, gst, invoice-number, availability,
│   │                            # dates, phone, whatsapp, upi, export
│   └── supabase/                # server.ts, client.ts, admin.ts (server-only), middleware.ts
├── hooks/                       # useRealtime, useDraft, ...
├── messages/en.json             # all UI strings
└── types/                       # shared types (inferred from Drizzle/Zod where possible)
drizzle/
├── schema/                      # one file per domain (see DATABASE.md)
├── migrations/                  # generated SQL + hand-written RLS/constraints, committed
└── seed.ts                      # dev only
tests/ unit/ integration/ e2e/
```

## 5. Architecture rules

1. Pages are thin: fetch via `server/<module>/queries.ts`, render components. No database
   access in components or `app/` files.
2. All business rules that can be pure live in `lib/` (e.g. GST, availability) and have unit
   tests. `server/` orchestrates: auth → permission → validate → `lib/` logic → DB → audit.
3. Server actions return `Result<T>` (see API.md §2); they never throw raw errors to the client.
4. Multi-step writes (finalise bill, booking, day-end) run in **one transaction**.
5. Reuse before creating: check `components/shared` and `lib/` first.
6. No new dependency without a one-line reason in the task report; anything significant gets an
   ADR.
7. Times are stored as `timestamptz` (UTC); "business date" is computed in `Asia/Kolkata` by
   `lib/dates.ts`.
8. Money is `bigint` paise end-to-end; formatting only at the edge (`<Money>` component).

## 6. Authentication and authorization
- Staff sign in with email + password (Supabase Auth). Invites are created server-side with the
  service-role key.
- `middleware.ts` refreshes the session and redirects unauthenticated users away from `(app)`.
- `getSession()` loads `staff` (salon_id, role, level, staff_id, is_active); an inactive or
  unknown staff member gets a forced sign-out.
- `requirePermission(ctx, capability)`: one capability map in `server/_core/permissions.ts`
  mirroring PRD §5. The UI hides what the role can't do; the server enforces it.
- Owner approval: a PIN (hashed with bcrypt/argon2) checked server-side, or a remote
  `approval_requests` row approved by the owner's session.

## 7. Realtime
- `useRealtime({ table, salonId, onChange })` subscribes with a `salon_id=eq.<id>` filter,
  debounces refetches (300 ms) and unsubscribes on unmount.
- Published tables are listed in DATABASE.md §6; each must have RLS select policies first.
- Pages must be correct without Realtime (initial server render + refresh).

## 8. Error handling
- Error codes: `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION`, `NOT_FOUND`, `CONFLICT` (e.g. slot
  taken, duplicate phone), `APPROVAL_REQUIRED`, `RATE_LIMITED`, `INTERNAL`.
- The UI maps codes to friendly messages (next-intl); form input is preserved; a retry button is
  shown for network/internal errors.
- Unexpected errors go to Sentry with no PII (phone, names) in the payload.
- Route-level `error.tsx` and `not-found.tsx` in each segment.

## 9. Environments and configuration

| Env | App | Database | Notes |
|-----|-----|----------|-------|
| Local | `pnpm dev` | Supabase `salon-dev` | seed data allowed |
| Preview | Vercel preview per PR | `salon-dev` | test before merge |
| Production | Vercel `main` | Supabase `salon-prod` (paid plan) | migrations run manually by the owner |

Env vars: see API.md §6 and `.env.example`. Validate them at boot with Zod (`src/env.ts`); fail
fast if any are missing.

## 10. Testing and deployment
- Per task: typecheck, lint, unit, relevant integration/e2e, build (see TEST_PLAN.md).
- CI (GitHub Actions) on every PR: install → typecheck → lint → unit tests → build. E2E runs
  against the Vercel preview.
- Deploy: PR → preview → QA → merge → production. Production migrations go before the code that
  needs them.

## 11. [LATER] scaling notes
- Multi-branch: `branch_id` already on operational tables; add a branch switcher and
  branch-scoped RLS.
- WhatsApp Business API, Razorpay: add `server/integrations/<provider>` with webhook routes,
  signature verification and idempotency keys.
- Heavy reports: materialised views or a nightly summary table if queries slow down.
- Offline billing: local queue (IndexedDB) and sync, only if pilots demand it.
