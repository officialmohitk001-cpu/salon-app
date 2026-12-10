# Security requirements

> Security is built in from TASK-001, not added before launch. The final audit (PROMPTS.md P8)
> checks every item here.

## 1. Authentication
- Staff only, via Supabase Auth (email + password, invite-based). No public sign-up in the MVP.
- Every `(app)` route is protected by middleware **and** a server-side `getSession()`; the
  middleware alone is not trusted.
- Deactivated staff: sessions are revoked server-side, and `getSession()` rejects them even with
  a valid token.
- Owner approval PIN: hashed, 5 wrong attempts → 15-minute lock, audit-logged.

## 2. Authorization
- One capability map (`server/_core/permissions.ts`) mirroring PRD §5. Every server action and
  query calls `requirePermission` **before** reading input-dependent data.
- **Tenant isolation:** all server DB access goes through `scoped(ctx)`, which adds `salon_id`; IDs
  from the client are always re-checked against the salon (no trusting `salonId` from forms).
- Stylists: "own" checks on appointments/queue; masked phones in every response; no client
  export/search by phone.
- Never trust the client for prices, totals, tax or discounts: the server recalculates
  everything from IDs + quantities at finalise.

## 3. Database
- RLS enabled on every table; deny by default; policies per DATABASE.md §6. Supabase Security
  Advisor must show 0 errors before each release.
- The Drizzle connection bypasses RLS → the `scoped()` rule above is mandatory; a test fails if
  `db` is imported outside `server/_core`.
- Insert-only tables: `audit_logs`, `client_ledger`. Finalised bills are immutable (DB trigger).
- Parameterised queries only (Drizzle); raw SQL only in migrations or reviewed `sql`
  templates.

## 4. Secrets
- `.env*` in `.gitignore`; `.env.example` has names only.
- `SUPABASE_SERVICE_ROLE_KEY` only in `lib/supabase/admin.ts` (marked `import 'server-only'`).
  Only `NEXT_PUBLIC_*` vars may reach the browser.
- Env validated at boot (`src/env.ts`). Secrets never appear in logs, errors or Sentry.
- If a secret leaks: rotate it in Supabase/Vercel immediately and record it in MEMORY.md.

## 5. Input and output
- Zod validation for every action, route param and search param; reject unknown keys.
- Lengths capped (names 100, notes 2,000); phone normalised; GSTIN format + checksum.
- React escaping only; no `dangerouslySetInnerHTML`. WhatsApp/UPI links built with
  `encodeURIComponent`.
- CSV import: parse server-side, max 5 MB / 10,000 rows, strip formula prefixes (`= + - @`) on
  export to prevent CSV injection.

## 6. Public surfaces
- `/book/[slug]`, `/i/[token]`, manage links: tokens are 32 random bytes, URL-safe, stored as
  SHA-256 hashes; pages are `noindex`; responses contain only what the page shows.
- Rate limits and abuse controls per API.md §7.
- Public bill: no client phone shown in full (masked); no other bills linkable.

## 7. CSRF, headers, sessions
- Server actions use Next.js built-in origin checks; route handlers that change data are not
  allowed (they're read-only).
- Security headers: CSP (self + Supabase + Sentry), `X-Frame-Options: DENY` (except the print
  view if needed), `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy` minimal, HSTS (Vercel).
- Cookies: httpOnly, secure, sameSite=lax (Supabase SSR defaults).

## 8. File uploads
- Images only (`image/png`, `image/jpeg`, `image/webp`), max 1 MB logos / 2 MB photos; the type
  is checked server-side; files renamed to `<uuid>.<ext>`; uploads go to the salon's folder via a
  server-issued signed upload URL.

## 9. Privacy (DPDP)
- Marketing consent stored with a timestamp; win-back/birthday links only for consented clients.
- Export and anonymise per DATABASE.md §7; both owner-only and audit-logged.
- Data stays in India (Mumbai). Privacy policy + terms pages before launch.
- Minimal PII in analytics/monitoring (none by default).

## 10. Dependencies and supply chain
- Lockfile committed; `pnpm audit` in CI (fail on high/critical); Dependabot/Renovate weekly.
- New packages need a reason in the task report; avoid unmaintained packages.

## 11. Logging and monitoring
- Audit log for business-sensitive actions (list in DATABASE.md `audit_logs`).
- Sentry for errors with PII scrubbing; uptime check on `/api/health`.
- Alerts: error spike, health check down, failed migrations.

## 12. Release checklist (each production deploy)
- [ ] Security Advisor: 0 errors · Performance Advisor reviewed
- [ ] No secrets in the diff (`git diff` scan) · `pnpm audit` clean
- [ ] RLS isolation tests pass · permission tests pass
- [ ] Migrations reviewed and applied to prod before deploy
- [ ] Backups confirmed for prod
