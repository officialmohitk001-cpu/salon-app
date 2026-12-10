# Tasks

> One task per Claude Code session, using PROMPTS.md **P2**. Each task is a small vertical slice
> (UI → server → DB → tests) that can be verified on its own. Mark `[x]` only after its checks
> pass and it's committed. Spec references: PRD §, DATABASE §, TEST_PLAN §.
> Status key: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked (write why in
> MEMORY.md).

## Phase 0: Planning (no code)
- [ ] TASK-000 · Kickoff (START_PROMPT.md): Claude Code reads all docs, checks the environment,
  reports only blocking issues (with recommended fixes), then starts Phase 1. Done when: agreed
  doc fixes are applied and TASK-001 has started.

## Phase 1: Foundation
- [ ] TASK-001 · Scaffold Next.js + TS strict + Tailwind + shadcn + pnpm; design tokens
  (DESIGN §2–4); fonts; next-intl; PWA manifest; `src/env.ts`. Done when: the app runs and
  shows a tokenised sample page; build passes.
- [ ] TASK-002 · Connect Supabase `salon-dev` + Drizzle (pooled/direct URLs); `/api/health`.
  Done when: health returns DB ok.
- [ ] TASK-003 · Schema + migrations per DATABASE §1–5 (extensions, enums, tables, indexes,
  exclusion constraint, immutability trigger). Done when: migrations apply cleanly to
  `salon-dev`.
- [ ] TASK-004 · RLS policies, Realtime publication, storage buckets per DATABASE §6 + RLS
  isolation tests (TEST_PLAN §3). Done when: Security Advisor shows 0 errors; tests pass.
- [ ] TASK-005 · Seed script per DATABASE §8. Done when: `pnpm db:seed` is re-runnable and
  creates 5 logins.
- [ ] TASK-006 · Auth: login/logout, set-password, middleware, `getSession`, inactive-staff
  block. Done when: E1 (partial) passes.
- [ ] TASK-007 · `server/_core`: `scoped()`, permissions map (PRD §5), `Result` + error codes,
  `writeAudit`, idempotency helper, "no raw db import" test. Done when: unit tests pass.
- [ ] TASK-008 · `lib/` money, dates, phone (+ mask), GSTIN validator. Done when: TEST_PLAN
  §2.4 passes.
- [ ] TASK-009 · `lib/gst.ts` + `lib/invoice-number.ts`. Done when: TEST_PLAN §2.1–2.2 pass
  exactly.
- [ ] TASK-010 · App shell: role-aware bottom nav/sidebar, top bar (connection dot), shared
  states (Empty/Error/Skeleton), `useRealtime`. Done when: E1 passes at 360px and 1280px.
- [ ] TASK-011 · CI (GitHub Actions: typecheck, lint, unit, build, `pnpm audit`) + Vercel
  preview with `salon-dev`. Done when: a PR shows green checks and a preview URL.

## Phase 2: Onboarding, settings, catalogue (PRD §7.1–7.2)
- [ ] TASK-012 · Onboarding wizard steps 1–2: basics + logo upload + salon type.
- [ ] TASK-013 · Tax setup step (registration type, GSTIN, inclusive toggle) + plain-language
  help.
- [ ] TASK-014 · Working hours + holidays + UPI ID; finish wizard → dashboard.
- [ ] TASK-015 · Categories + services CRUD (list, search, filter, soft delete, audit).
- [ ] TASK-016 · Service variants editor (hair length / staff level / custom).
- [ ] TASK-017 · Indian menu templates (men/women/unisex) + one-tap import with price editing.
- [ ] TASK-018 · Retail products CRUD (HSN, rate, barcode).
- [ ] TASK-019 · Settings page (all settings incl. discount limits, printer, footer, approval
  PIN). Done when (phase): a fresh owner sets up a salon in < 10 min on a phone.

## Phase 3: Staff (PRD §7.3)
- [ ] TASK-020 · Staff list + invite (email + WhatsApp invite link) + deactivate.
- [ ] TASK-021 · Staff profile: level, colour, photo, skills.
- [ ] TASK-022 · Shifts (weekly) + leave.
- [ ] TASK-023 · `lib/availability.ts` + `getAvailability` query. Done when: TEST_PLAN §2.3
  passes.

## Phase 4: Clients (PRD §7.4)
- [ ] TASK-024 · Client create/edit + quick-add sheet (duplicate-phone handling).
- [ ] TASK-025 · Instant search (trigram) by name/phone digits. Done when: < 200 ms on 1,000
  seeded clients.
- [ ] TASK-026 · Client profile (sections with empty states; dues balance).
- [ ] TASK-027 · Stylist privacy: masked phones, no phone search/export (+ permission tests).
- [ ] TASK-028 · Merge duplicates (owner, audit).
- [ ] TASK-029 · CSV/Excel import (mapping, preview, error report).
- [ ] TASK-030 · DPDP export + anonymise (owner, audit).

## Phase 5: Billing / POS (PRD §7.5): the pilot milestone
- [ ] TASK-031 · POS layout (DESIGN §7) + add service lines with variant + stylist; draft
  autosave.
- [ ] TASK-032 · Product lines (search/barcode) + staff split by %.
- [ ] TASK-033 · Live totals with `lib/gst.ts`; doc type by registration; rate-wise summary;
  round-off.
- [ ] TASK-034 · Discounts (line/bill, ₹/%) + limit + approval (PIN + remote request, live).
- [ ] TASK-035 · Payment sheet: cash (change), UPI (QR), card, split; tips per stylist.
- [ ] TASK-036 · Finalise transaction: recalculation, numbering lock, idempotency, immutability.
  Done when: the numbering race + tampering tests pass.
- [ ] TASK-037 · Part payment → dues ledger; collect dues; owner write-off.
- [ ] TASK-038 · Bill view, bills list (filters), cancel (owner), refund.
- [ ] TASK-039 · Print layouts 58/80mm/A4 + PDF route (ADR for the PDF library).
- [ ] TASK-040 · Public bill link `/i/[token]` + WhatsApp share.
- [ ] TASK-041 · Day-end closing + petty expenses + owner review/reopen.
- [ ] TASK-042 · E2E E2, E3, E4, E8, E9 + manual QA (TEST_PLAN §6). Done when: a median
  walk-in bill < 30 s on a real phone.
- [ ] **MILESTONE: pilot salon starts billing** (deploy per WORKFLOW §6 first).

## Phase 6: Appointments + queue (PRD §7.6)
- [ ] TASK-043 · Calendar day view (stylist columns; mobile switcher), read-only.
- [ ] TASK-044 · Create appointment (multi-service, any stylist) + busy-slot writes. Done when:
  the double-booking race test passes.
- [ ] TASK-045 · Reschedule (drag/form), cancel, no-show, block time.
- [ ] TASK-046 · Status flow + stylist "My day" view.
- [ ] TASK-047 · Week view + Realtime on calendar (E6).
- [ ] TASK-048 · Queue board (tokens, wait estimate, who's free) + Realtime.
- [ ] TASK-049 · Bill from appointment/queue (prefill) (E5).
- [ ] TASK-050 · "Tomorrow" reminders list with WhatsApp links + sent marker; client profile
  history/upcoming filled.

## Phase 7: Online booking (PRD §7.7)
- [ ] TASK-051 · Public booking wizard (services → stylist → date → slot).
- [ ] TASK-052 · Confirm: client match/create, rate limits, honeypot, toast to the front desk.
- [ ] TASK-053 · Confirmation page (.ics, directions, WhatsApp) + manage link (cancel/reschedule
  within notice).
- [ ] TASK-054 · Booking settings + marketing kit (link, A5 QR poster, bio text) + E7.

## Phase 8: Dashboard + reports (PRD §7.8)
- [ ] TASK-055 · Owner dashboard (stat cards, alerts, 7-day chart, live).
- [ ] TASK-056 · Receptionist + stylist dashboards.
- [ ] TASK-057 · Sales register report + Excel export (with CSV-injection guard).
- [ ] TASK-058 · Staff performance report.
- [ ] TASK-059 · GST report for the CA + E10. Done when: the CA confirms the layout.
- [ ] TASK-060 · Dues, clients (new/returning/source/inactive + win-back), discounts reports.
- [ ] TASK-061 · Audit log viewer (owner, filters).

## Phase 9: Release
- [ ] TASK-062 · QA pass (PROMPTS **P5**) across all journeys; fix by severity.
- [ ] TASK-063 · Security audit (PROMPTS **P6**) against SECURITY.md; fix by severity.
- [ ] TASK-064 · Code review + refactor (PROMPTS **P7**).
- [ ] TASK-065 · Production setup (PROMPTS **P9**): `salon-prod` (paid), Vercel prod, domain,
  SMTP, env, migrations.
- [ ] TASK-066 · Monitoring (PROMPTS **P10**): Sentry, uptime, alerts, backup drill.
- [ ] TASK-067 · Final production audit (PROMPTS **P8**) → verdict READY.
- [ ] TASK-068 · Pilot launch: 2 weeks; measure PRD §14 metrics; log feedback in MEMORY.md.

## Backlog (post-MVP; promote via PROMPTS **P11**)
Packages/memberships/wallet · WhatsApp Business API · commissions + attendance · inventory ·
reviews/loyalty/referrals · Razorpay deposits/links · customer OTP login · multi-branch UI ·
Hindi · SaaS layer.
