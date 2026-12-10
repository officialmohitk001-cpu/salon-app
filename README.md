# Salon App

Salon management web app for Indian salons: walk-in billing with GST, appointments, walk-in
queue, online booking and an owner dashboard.

> The app code doesn't exist yet. Claude Code builds it task by task from `TASKS.md`.
> To start: complete WORKFLOW.md §2 (setup), then paste `START_PROMPT.md` into Claude Code.

## Project documents
| File | Purpose |
|------|---------|
| `START_PROMPT.md` | The first prompt to paste into Claude Code |
| `CLAUDE.md` | Rules Claude Code follows (loads automatically) |
| `TASKS.md` | Ordered task list: what to build next |
| `docs/WORKFLOW.md` | How you run the project, step by step |
| `docs/PRD.md` | What we're building and why |
| `docs/ARCHITECTURE.md` | How it's built |
| `docs/DATABASE.md` | Data model, RLS, migrations |
| `docs/API.md` | Server actions, routes, integrations, env vars |
| `docs/DESIGN.md` | Look, feel and UI rules |
| `docs/SECURITY.md` | Security requirements and release checklist |
| `docs/TEST_PLAN.md` | What "working" means |
| `docs/DECISIONS.md` | Permanent decisions and why |
| `docs/MEMORY.md` | Current project state |
| `docs/PROMPTS.md` | Copy-paste prompts for Claude Code |

## Setup (filled in by TASK-001/002)
1. `pnpm install`
2. Copy `.env.example` to `.env.local` and fill in the `salon-dev` values.
3. `pnpm db:migrate && pnpm db:seed`
4. `pnpm dev` → http://localhost:3000

## Important
Tax rates, rounding and bill formats must be confirmed by the salon's CA before going live.
