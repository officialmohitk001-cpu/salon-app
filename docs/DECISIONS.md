# Architecture decisions (ADRs)

> Permanent decisions and why. Claude Code must not reverse one without a new ADR that I
> approve. Format: Decision · Reason · Consequences.

## ADR-001 · Supabase in Mumbai as the backend
**Decision:** Supabase (Postgres, Auth, Realtime, Storage), region `ap-south-1`.
**Reason:** One managed service covering all MVP needs; data hosted in India; live updates built in.
**Consequences:** Vendor coupling for Auth/Realtime (Postgres itself is portable). Two projects:
`salon-dev`, `salon-prod` (paid in production for backups and no pausing).

## ADR-002 · Next.js full-stack monolith with server actions
**Decision:** No separate backend or REST API in the MVP.
**Reason:** One codebase and one deploy; server actions give typed calls; enough for the scale.
**Consequences:** Webhooks/integrations later go in route handlers under `app/api`.

## ADR-003 · Drizzle with a privileged connection + `scoped()`; RLS for the browser path
**Decision:** Server queries use Drizzle via the pooled connection (bypasses RLS); tenant
isolation is enforced by `scoped(ctx)` + `requirePermission`. RLS (deny by default) protects
everything the browser can reach (Realtime, Storage, anon key).
**Reason:** Simple, fast server code with typed queries; RLS still guards the browser.
**Consequences:** `scoped()` is mandatory; a test blocks raw `db` imports outside `_core`.

## ADR-004 · Money in integer paise; tax rates in basis points
**Reason:** No floating-point errors in bills or reports.

## ADR-005 · Tax is data, defaults: services 5% (SAC 999721), products per HSN
**Reason:** GST changed on 22 Sep 2025 (salon services 18% → 5% without ITC) and may change again;
product rates vary. **Consequences:** Rates are snapshotted on bill lines; the CA confirms the
setup.

## ADR-006 · Gap-free numbering via a locked counter row
**Decision:** `document_counters` row `SELECT … FOR UPDATE` in the finalise transaction; the
number is assigned only at finalise (drafts have none).
**Reason:** Legal requirement for consecutive numbers ≤ 16 chars per FY; Postgres sequences can
leave gaps.

## ADR-007 · Double-booking prevented by an exclusion constraint on `staff_busy_slots`
**Reason:** UI checks race; one table covers appointments and blocks.

## ADR-008 · Billing before appointments
**Reason:** Walk-in-heavy salons get value on day 1 from billing; earlier pilot and feedback.

## ADR-009 · WhatsApp via `wa.me` links, UPI via deep link/QR; no paid APIs in the MVP
**Reason:** Zero cost and zero approvals; proves demand before paying per message or
transaction.

## ADR-010 · No customer login in the MVP
**Reason:** Lower friction for booking; tokens for manage links and the public bill.

## ADR-011 · Multi-tenant (`salon_id`) + `branch_id` from day 1, single-branch UI
**Reason:** Avoids a rewrite for multi-branch/SaaS; little cost now.

## ADR-012 · next-intl from day 1, English only
**Reason:** Hindi/regional later without touching every component.

## ADR-013 · Light mode only; Inter + Noto Sans Devanagari
**Reason:** Scope control; Hindi-ready typography.

<!-- Add new ADRs below: ADR-014 · <title> -->
