# CLAUDE.md: rules for Claude Code

Salon management web app for Indian salons (walk-in billing, GST bills, appointments, queue,
online booking, owner dashboard). Next.js + TypeScript + Supabase (Mumbai) + Drizzle.

## Read before working
| File | Read when |
|------|-----------|
| `docs/MEMORY.md`, `TASKS.md` | Every session start |
| `docs/PRD.md` | What/why: scope, roles, journeys, tax rules (§9) |
| `docs/ARCHITECTURE.md` | Stack, folder structure, layering rules, security boundaries |
| `docs/DATABASE.md` | Any schema, query or RLS work |
| `docs/API.md` | Any server action, route, integration or env var |
| `docs/DESIGN.md` | Any UI |
| `docs/SECURITY.md` | Auth, permissions, public pages, uploads, secrets |
| `docs/TEST_PLAN.md` | Every task (what "done" means) |
| `docs/DECISIONS.md` | Before proposing to change an approach |

The docs are the source of truth. If code and docs disagree, stop and tell me; don't silently
pick one.

## Non-negotiables
1. **Money** is integer paise (`bigint`) end-to-end; format only in `<Money>`. Tax rates are
   basis points.
2. **All tax maths lives in `lib/gst.ts`** and follows PRD §9 exactly. Rates/codes are data
   (services default 5%, SAC 999721; products per HSN). Never hard-code a rate elsewhere.
3. **The server recalculates** prices, discounts, tax and totals at finalise; never trust the
   client.
4. **Document numbers**: gap-free per salon + type + FY via the locked counter (ADR-006),
   ≤ 16 chars.
5. **Every server action:** `getSession` → `requirePermission` → Zod → logic → `scoped()` DB
   (transaction if multi-step) → `writeAudit` if sensitive. Never import the raw `db` outside
   `src/server/_core`.
6. **RLS on every table**, deny by default. Never add a table to Realtime without select
   policies. The service-role key is used only in `lib/supabase/admin.ts`.
7. **Stylists never receive full client phone numbers** from any server response.
8. **Finalised bills are immutable**; anything on a bill is never hard-deleted.
9. **Time:** store UTC, show IST; business date via `lib/dates.ts`.
10. **Secrets:** never in code, logs or commits; keep `.env.example` current.

## Commands
`pnpm dev` · `pnpm build` · `pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm test:e2e` ·
`pnpm db:generate` · `pnpm db:migrate` (salon-dev) · `pnpm db:seed` (salon-dev).
`pnpm db:migrate:prod` is run **only by me**.

## Code conventions
- TypeScript strict, no `any`; Server Components by default; `"use client"` only when needed.
- Folder layering per ARCHITECTURE §4–5: `app/` thin → `server/<module>/{queries,actions,schemas}`
  → `lib/` pure logic. No DB logic in components.
- Reuse `components/shared` and `lib/` before creating anything new. Small functions, clear
  names, no duplication.
- UI strings in `messages/en.json` (next-intl). Design tokens only (DESIGN.md). Every screen
  has loading, empty and error states and works at 360px.
- New dependency → one-line reason in the report; a significant one → ADR.
- Schema changes only as new migrations (never edit applied ones, never via the dashboard),
  plus a DATABASE.md update in the same commit.

## How to work (every task)
READ → UNDERSTAND → PLAN → IMPLEMENT → TEST → REVIEW → FIX → COMMIT → UPDATE DOCS.
- One TASK per session (TASKS.md). Don't touch unrelated files or expand scope.
- Plan first; **wait for my approval** when the task touches the schema, money/tax,
  permissions/RLS, or deleting data.
- Run `pnpm typecheck && pnpm lint && pnpm test && pnpm build` (+ e2e when a journey changed);
  fix failures; never delete or weaken tests to pass.
- Report: files changed, what was done, tests run, manual test steps per role, remaining issues.
- One branch per phase (`feat/phase-N`), one commit per task with a conventional message
  (`feat(task-NNN): …`, `fix:`, `docs:`, `chore:`). Merge to `main` at the end of the phase.
- End of session: update TASKS.md, docs/MEMORY.md and docs/DECISIONS.md (PROMPTS.md P3).

## Stop and ask when
Requirements are unclear or conflict · a change touches money, tax, permissions or deletion
beyond the task · a migration could lose data · you'd need a new service, paid API or major
dependency · tests can't pass without changing a requirement.
