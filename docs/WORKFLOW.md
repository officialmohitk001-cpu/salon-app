# Workflow: from idea to production

> Your step-by-step guide. Claude Code follows CLAUDE.md; you follow this file.

## 1. The full lifecycle (where each doc fits)

```
IDEA ─► DEFINE USER + PRD ─► PRD.md
     ─► TECH STACK + ARCH ─► ARCHITECTURE.md · DECISIONS.md
     ─► DATA + API ────────► DATABASE.md · API.md
     ─► DESIGN ────────────► DESIGN.md
     ─► RULES ─────────────► CLAUDE.md · SECURITY.md
     ─► TASK BREAKDOWN ────► TASKS.md · TEST_PLAN.md
     ─► SETUP ─────────────► §2 below + TASK-001…011
     ─► DEVELOPMENT ───────► §3 loop, one TASK at a time
     ─► TESTING / SECURITY / CODE REVIEW ─► PROMPTS P5 · P6 · P7 (end of each phase)
     ─► PREVIEW DEPLOY ───► every PR gets a Vercel preview
     ─► QA ───────────────► TEST_PLAN §6 manual checklist
     ─► PRODUCTION ───────► §6 + PROMPTS P8 · P9
     ─► MONITORING ───────► PROMPTS P10
     ─► ITERATION ────────► pilot feedback → PROMPTS P11
```
Never jump from IDEA → AI → DEPLOY.

**Status today:** planning is done. Your next steps: setup (§2.1), then paste START_PROMPT.md
(§2.2).

## 2. Before coding

### 2.1 One-time setup (about 30 minutes)
1. **Install:** Node.js LTS, pnpm (`npm i -g pnpm`), Git, VS Code, Claude Code, GitHub account.
   Check: `node --version`, `pnpm --version`, `git --version`.
2. **Project folder:** unzip this pack as `salon-app/`, then `git init`, create a private GitHub
   repo, and push the docs as the first commit (`docs: initial project documents`).
3. **Supabase (live database):**
   1. Create project **`salon-dev`**, region **South Asia (Mumbai)**; save the DB password in a
      password manager.
   2. **Connect** → copy the Transaction pooler string (6543) → `DATABASE_URL`, and the
      Direct/Session string (5432) → `DIRECT_URL`. **Project Settings → API** → URL, anon key,
      service-role key.
   3. Copy `.env.example` → `.env.local` and fill it in. Never commit it.
   4. **Authentication → URL Configuration:** Site URL `http://localhost:3000`.
4. **Vercel:** sign up with GitHub, import the repo (done properly in TASK-011).
5. **Optional:** connect the Supabase MCP to Claude Code (PROMPTS P12), read-only, dev only.

### 2.2 Start development
Open a terminal in `salon-app/`, run `claude`, and paste the whole of **START_PROMPT.md**. Answer
its questions (if any), type **go**, and it starts building Phase 1. After Phase 1, use the loop
in §3 with **P1 → P2 → P3** for each task.

## 3. The development loop (every task)

```
 ┌─► (new phase? git checkout -b feat/phase-N)
 │   /clear  (fresh context per task)
 │   P1  session start: where are we?
 │   P2  task prompt (6 parts: context, task, files, constraints, acceptance, testing)
 │       └─ review its plan ─ not right? ask for changes ─ approve
 │   Claude Code implements → runs typecheck/lint/test/build → reports
 │   YOU test: pnpm dev at 360px + desktop, each role (seed logins)
 │   Bug? → P4 with the exact error/steps (never just "fix this")
 │   P3  update TASKS / MEMORY / DECISIONS → commit
 │   push (end of phase: PR → CI green → Vercel preview → check → merge)
 └── next task
```

**End of each phase:** P5 (QA) → P7 (code review) → fix by severity → (P6 security audit after
Phase 5 and before launch).

**Rules that save time and money**
- One task per session; small tasks beat big ones ("UI only" → then "server + tests").
- Use plan mode (Shift+Tab) for schema, money, permissions.
- Never approve a plan you don't understand: ask "explain like I'm the salon owner".
- Off track? `git restore .` or reset to the last good commit and re-prompt. Cheaper than
  patching.
- Test live features with two browser windows (front desk + stylist).
- Look at data in the Supabase Table Editor; never change structure there.
- Messy dev data → ask Claude Code to re-run the seed.
- Keep docs true: if the app changed and the docs didn't, run P3.

## 4. Branching and environments
```
main ─────────────────────────────► production (salon-prod)
  └─ feat/phase-5 ─► PR ─► CI ─► preview (salon-dev) ─► QA ─► merge
  └─ fix/<bug> ─────► PR ─► …
```
Local and preview use `salon-dev`; only `main` uses `salon-prod`.

## 5. How the salon uses the app (day to day)

```
OPEN       Front desk enters opening cash
ARRIVALS   Online booking ─┐
           Phone booking ──┼─► Appointment ─► checked_in ─┐
           Walk-in ────────┴─► Queue (token, est. wait) ───┤
SERVICE                                Stylist serves → completed
BILLING    POS: services (variant by hair length / stylist level) + products
             + discount (owner approval above limit) + tip
             + GST 5% on services (CGST 2.5% + SGST 2.5%); products per HSN rate
             → Tax Invoice / Bill of Supply / Receipt (INV/26-27/00001)
PAYMENT    Cash / UPI QR / card / split; part-paid → dues on client
AFTER      Print (58/80mm) or WhatsApp link; owner dashboard updates live
CLOSE      Day-end: expected vs counted cash, petty expenses, variance → owner review
MONTH-END  GST report → CA
```

| Role | Daily work |
|------|-----------|
| Owner | Setup, prices, staff, approvals, dashboard, reports, day-end review |
| Receptionist | Queue, bookings, check-in, billing, dues, WhatsApp reminders, day-end count |
| Stylist | Own day and queue, next client, own sales and tips; no client phone numbers |
| Customer | Books and manages online; gets the bill on WhatsApp |

## 6. Going live (TASK-065 to TASK-068)
1. **Supabase `salon-prod`** (Mumbai) on a **paid plan** (free projects pause and lack daily
   backups). Custom SMTP for invites. Auth Site URL = your domain.
2. **Vercel production:** env vars with prod values, function region `bom1`, custom domain
   (HTTPS automatic).
3. **Migrations:** you run `pnpm db:migrate:prod` before deploying the code that needs it. Never
   seed prod.
4. **Checks:** SECURITY.md §12 checklist · P8 verdict READY · Sentry + uptime (P10) · backup
   restore drill done · privacy policy + terms pages · **CA signs off** tax setup, bill
   formats and the GST report.
5. **Production QA on the live URL:** login per role, walk-in bill, print, WhatsApp, UPI scan,
   booking, day-end, on a real phone over 4G.
6. **Pilot (2 weeks):** sit at the counter on a busy day; track PRD §14 metrics; log feedback in
   MEMORY.md; fix the top pains first; then start the backlog with P11.

## 7. Final file structure

```
salon-app/
├── CLAUDE.md                 # Claude Code rules (auto-loaded)
├── TASKS.md                  # what to build next
├── START_PROMPT.md           # first prompt for Claude Code
├── README.md · .env.example · .gitignore
├── docs/
│   ├── WORKFLOW.md  PRD.md  ARCHITECTURE.md  DATABASE.md  API.md  DESIGN.md
│   ├── SECURITY.md  TEST_PLAN.md  DECISIONS.md  MEMORY.md  PROMPTS.md
├── .github/workflows/ci.yml  # TASK-011
├── middleware.ts · drizzle.config.ts · next.config.ts · package.json · tsconfig.json
├── drizzle/
│   ├── schema/               # salons, staff, catalogue, clients, appointments, billing, cash, audit
│   ├── migrations/           # generated + hand-written SQL (RLS, constraints, triggers)
│   └── seed.ts
├── public/                   # icons, manifest assets
├── src/
│   ├── app/
│   │   ├── (auth)/           # login, set-password, auth/callback
│   │   ├── (app)/            # dashboard, pos, bills, queue, appointments, clients, catalogue,
│   │   │                     # staff, day-end, reports, audit, settings, onboarding
│   │   ├── book/[salonSlug]/ # public booking (+ confirmed, manage/[token])
│   │   ├── i/[token]/        # public bill
│   │   └── api/              # bills/[id]/pdf, book/ics/[token], health
│   ├── components/ ui/ shared/ <module>/
│   ├── server/ _core/ <module>/{queries,actions,schemas}.ts
│   ├── lib/                  # money, gst, invoice-number, availability, dates, phone,
│   │   │                     # whatsapp, upi, export
│   │   └── supabase/         # server, client, admin (server-only), middleware
│   ├── hooks/ · messages/en.json · types/ · env.ts
└── tests/ unit/ · integration/ · e2e/
```
