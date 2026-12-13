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

## Next
- Step 1: database tables, row-level security, privacy test

## Problems
- None open.
- Fixed: first Vercel build failed ("No Output Directory named public") because the project was imported from empty `main`; added vercel.json with framework nextjs.

## Lessons
- Windows PowerShell 5 adds an invisible marker (BOM) when saving UTF-8 files; write files with Node or `-Encoding ascii` instead.
