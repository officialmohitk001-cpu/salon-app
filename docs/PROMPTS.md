# Claude Code prompts

> Copy-paste prompts for this project, adapted from the "Important Vibecoding Prompts" guide.
> CLAUDE.md already loads automatically, so the prompts point to the docs instead of repeating
> rules. Replace `<…>`.

| # | When | Prompt |
|---|------|--------|
| P0 | Once, to start | Start development (START_PROMPT.md) |
| P1 | Start of every session | Session start |
| P2 | Every task | Task (6-part structure) |
| P3 | End of every session | Update memory and docs |
| P4 | Something broke | Debug / root cause |
| P5 | End of each phase + before launch | QA |
| P6 | End of Phase 5 + before launch | Security audit |
| P7 | End of each phase | Code review |
| P8 | Before production | Final production audit |
| P9 | Going live | Production setup |
| P10 | After going live | Monitoring |
| P11 | Post-MVP feature | New feature (PRD first) |
| P12 | Optional | Connect the Supabase MCP (dev only) |

---

## P0 · Start development (TASK-000)
Use `START_PROMPT.md` in the project root: paste it as-is. It reviews the docs, checks your setup
and starts building Phase 1.

## P1 · Session start
```
Read docs/MEMORY.md and TASKS.md. Tell me in 3 lines: where we are, the next task, and any
blocker. Then wait.
```

## P2 · Task (use for every TASK in TASKS.md)
```
CONTEXT
We're building the salon app. Follow CLAUDE.md. For this task read: docs/PRD.md §<…>,
docs/DATABASE.md §<…>, docs/DESIGN.md §<…>, docs/TEST_PLAN.md §<…> (and API.md/SECURITY.md if
it touches actions, auth or public pages).

TASK
TASK-<NNN> · <title from TASKS.md>. Implement only this task.

FILES
Likely: <e.g. src/server/billing/, src/components/pos/, src/lib/gst.ts>. Inspect the existing code
there first and reuse what exists.

CONSTRAINTS
- Plan first: list the files you'll change, any schema/migration change, and the edge cases.
  Wait for my "go" if the task touches the schema, money/tax, permissions or deletion;
  otherwise proceed.
- Don't modify unrelated files, add dependencies without a reason, or change requirements
  silently. If something blocks you, stop and ask.
- Loading, empty, success and error states; server-side permission + Zod validation; scoped DB.

ACCEPTANCE CRITERIA
<copy the task's "Done when" + the relevant PRD bullets>

TESTING
Add/update the tests named in TEST_PLAN §<…>. Run: pnpm typecheck && pnpm lint && pnpm test &&
pnpm build (and pnpm test:e2e if a journey changed). Fix failures before reporting.

REPORT
1. Files changed  2. What was implemented  3. Tests run (pass/fail)  4. Manual test steps per
role at 360px and desktop  5. Remaining issues / follow-ups. Then commit with a conventional
message (feat/fix/chore: …) and run P3.
```

> Tip: if a task feels big, split it ("UI only, no server yet" → then "server + tests"). Small
> tasks leave less room for misunderstanding.

## P3 · Update memory and docs (end of every session)
```
Update the project documents to match reality:
- TASKS.md: mark finished tasks [x]; add any follow-up tasks you discovered (small, with Done when).
- docs/MEMORY.md: current status, completed, current task, next step, open questions, known issues.
- docs/DECISIONS.md: add an ADR for any lasting decision made in this session.
- Any other doc (PRD/DATABASE/API/DESIGN) that no longer matches the code.
Show me the diff summary, then commit as "docs: update memory after TASK-<NNN>".
```

## P4 · Debug / root cause
```
PROBLEM
ERROR: <exact error / screenshot / log>
EXPECTED: <…>
ACTUAL: <…>
STEPS TO REPRODUCE: <1. … 2. …>
ROLE / DEVICE / URL: <…>
CONSTRAINTS: <e.g. don't change the database schema>

TASK
Don't modify code yet. Reproduce or trace the failure, inspect the relevant code/logs/data, and
tell me: what is failing, why, which file is responsible, the smallest correct fix, and how
we'll test it. Wait for my go.
Then implement the smallest fix, add a regression test, and run the relevant tests.

RULES
No guessing or random patches; don't hide errors, weaken validation, delete tests or refactor
unrelated code. If evidence is missing, say what you need.

REPORT
Root cause, fix, files changed, tests run, remaining risk.
```

## P5 · QA (end of each phase)
```
You are a senior QA engineer. Read docs/PRD.md and docs/TEST_PLAN.md and the current code for
Phase <N>.
Test the core journeys of this phase: happy paths, edge cases, invalid inputs, every role's
permissions, DB/network failures, loading/empty/error states, and widths 360/768/1280. Add
missing unit/integration/e2e tests for business-critical behaviour.
Don't change production behaviour just to make tests pass; investigate failures.
REPORT: tests created/run, pass/fail, bugs found with severity (blocker/high/medium/low),
recommended fixes. Don't fix yet; wait for me to pick.
```

## P6 · Security audit
```
You are a senior application security engineer. Audit the project against docs/SECURITY.md,
ARCHITECTURE.md §3 and DATABASE.md §6.
Check: authentication, authorization per PRD §5 (every server action), tenant isolation via
scoped(), RLS on every table + Realtime publication, service-role key usage, secrets/env, input
validation, public pages and tokens, rate limits, file uploads, CSV import/export, XSS/injection,
headers, dependencies (pnpm audit), logging of PII, Supabase Security Advisor output.
Prioritise exploitable, high-impact issues. Don't weaken controls to hide issues.
REPORT: findings by severity with file:line and a proposed minimal fix. Wait for my go, then fix
in order and add a test for each fix.
```

## P7 · Code review (end of each phase)
```
You are a senior engineer reviewing before release. Review Phase <N> code against CLAUDE.md,
ARCHITECTURE.md §5 rules, DESIGN.md and API.md conventions.
Look for: architecture violations (DB access outside server/, logic in components), bugs, money
or tax maths outside lib/gst.ts, duplicate/dead code, inconsistent patterns, missing states,
unnecessary dependencies, performance issues (N+1 queries, missing indexes).
Don't rewrite working code for style. REPORT findings by severity; fix only clearly safe ones
after my go; run tests.
```

## P8 · Final production audit
```
You are the engineering lead approving launch. Audit the whole project against all docs/.
Verify (don't assume): PRD §14 success criteria and journeys J1–J10, UI consistency with DESIGN,
auth/authorization, DB integrity (constraints, immutability, numbering), tests and regressions,
performance budgets (TEST_PLAN §5), accessibility, states, env/deploy config, monitoring, backups
and restore, SECURITY.md §12 checklist.
Make no risky changes automatically.
OUTPUT: verdict READY / READY WITH WARNINGS / NOT READY; findings by severity; required fixes;
tests performed; what I must verify manually (real printer, UPI scan, CA sign-off).
```

## P9 · Production setup
```
You are a senior DevOps engineer. Prepare production per ARCHITECTURE.md §9–10 and WORKFLOW.md §6.
Steps: verify the production build; list every env var for Vercel production (values come from
me); prepare the migration plan for salon-prod (I run pnpm db:migrate:prod myself); configure
security headers, Supabase Auth URLs/SMTP for the prod domain, Vercel region bom1, and the
health check.
Rules: never use dev credentials or seed in prod; don't destroy data; flag anything needing
manual approval.
REPORT: what's configured, env vars needed, migration status, manual steps remaining.
```

## P10 · Monitoring
```
You are an SRE. Set up simple monitoring appropriate for a small production app: Sentry (errors,
with PII scrubbing), uptime check on /api/health, alerts for error spikes/downtime, logging of
critical business events (bill finalise failures, numbering conflicts, booking conflicts), and a
documented backup + restore drill.
No secrets or PII in logs; avoid noisy alerts.
REPORT: what's tracked, alert rules, backup/restore status, remaining gaps; update MEMORY.md.
```

## P11 · New post-MVP feature
```
CONTEXT
The MVP is live. I want to add: <feature from the TASKS.md backlog>. Pilot feedback: <…>.

TASK (no code yet)
1. Draft the PRD.md additions: problem, users, journeys, requirements, out of scope, success
   criteria; mark assumptions.
2. Draft the DATABASE.md / API.md / DESIGN.md / SECURITY.md changes, including how existing data
   is migrated.
3. Propose an ADR if it's a lasting decision (e.g. which WhatsApp provider).
4. Break it into small TASKS (TASK-<next>…) with "Done when", added to TASKS.md under a new
   phase.
Wait for my approval of the docs, then build each task with P2.
```

## P12 · Connect the Supabase MCP (optional, dev only)
```
Set up the Supabase MCP server for this Claude Code project so you can inspect salon-dev
(tables, RLS, advisors, logs).
Rules: least privilege: read-only mode and scoped to the salon-dev project only; never
connect it to salon-prod; don't commit tokens (use an env var / local settings that are
gitignored). Tell me what you need from me (access token, project ref) and any manual steps.
Verify by listing tables and running the security advisor. Report the tools available.
```
