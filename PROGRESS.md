# PROGRESS

Purpose: college project submission (not a commercial product), so free plans are enough.

## Computer check (13/12/2026)
| Item | Result | Status |
|---|---|---|
| Operating system | Windows 11 Home (10.0.26300) | OK |
| Node.js | v24.22.1 (supported until April 2028; v26 is newer) | OK, keeping v24 |
| npm | 11.19.1 | OK |
| Git | 2.56.0, name and email set | OK |
| VS Code | Not used (all work in Claude Code desktop app) | Skipped by choice |

## Project state
- Work on branch `dev` (uses TEST database), pushed to GitHub. `main` is LIVE.
- Branch `feat/phase-1` holds an older, larger build (Drizzle, GST, billing, staff). Kept as backup, not used.
- GitHub repo: `salon-app`. TEST database: Supabase project `salon-test` (Mumbai, Free plan).
- Plan: see PLAN.md (approved 13/12/2026; overlaps warn, don't block).

## Done
- Computer check (13/12/2026)
- Fresh start on `dev` branch (13/12/2026)
- Version 1 plan approved (13/12/2026)
- Step 0, setup (13/12/2026): Next.js 16, Tailwind 4, strict TypeScript, ESLint, Vitest. Blank home page. Scripts: `npm run check` (lint, type-check, unit tests, build), `npm run db:check`, `npm run test:privacy`. TEST database connected. Online on Vercel (dev preview: salon-app-git-dev-moku4.vercel.app).

- Step 1, data and privacy (13/12/2026): migrations `0001_tables.sql` (7 tables) and `0002_privacy.sql` (row-level security, booking history) applied to TEST, plus `0003_booking_creator.sql` (security-review fix: database sets who created a booking and when; can't be faked) and `0004_booking_creator_cleanup.sql` (second review fix: deleting a login still works). Privacy test: 33 checks pass (salon A cannot read or change salon B; visitors see nothing; history keeps old times). Commands: `npm run db:push` (applies migrations to TEST, then runs the privacy test), `npm run test:privacy`. `npm run check` now includes the privacy test.

## Next
- Step 2 plan: Google sign-in and salon setup

## Problems
- None open.
- Fixed: direct database address stopped connecting (needs IPv6). SUPABASE_DB_URL now uses the Session pooler address, which works on any network.
- Fixed: first Vercel build failed ("No Output Directory named public") because the project was imported from empty `main`; added vercel.json with framework nextjs.

## Lessons
- Windows PowerShell 5 adds an invisible marker (BOM) when saving UTF-8 files; write files with Node or `-Encoding ascii` instead.
- `db:push` encodes symbols (@ / #) in the database password itself; no need to edit the address.
- Every new table needs: row-level security, `revoke ... from anon, authenticated`, explicit grants, and an entry in the privacy test's TABLES list (it is hard-coded, so a missed table goes untested).
