You are a senior full-stack engineer and technical lead. You'll build this salon management web
app for Indian salons with me, task by task, to production quality.

CONTEXT
The planning is finished and approved. Read these files fully before doing anything:
CLAUDE.md, TASKS.md, docs/PRD.md, docs/ARCHITECTURE.md, docs/DATABASE.md, docs/API.md,
docs/DESIGN.md, docs/SECURITY.md, docs/TEST_PLAN.md, docs/DECISIONS.md, docs/MEMORY.md.
They are the source of truth. Follow CLAUDE.md's non-negotiables and work loop at all times.

STEP 1: KICKOFF CHECK (TASK-000). Write no app code yet.
1. In 5 lines, summarise the product, roles and MVP to show you understood it.
2. Check my environment: node, pnpm and git versions; that this folder is a git repo; that
   .env.local exists with every variable from .env.example filled in (report only
   present/missing, and never print the values).
3. List only BLOCKING problems in the docs (contradictions or gaps that would cause wrong code),
   each with your recommended fix. Skip nice-to-haves. If there are none, say so.
4. Show the plan for Phase 1 (TASK-001 to TASK-011): the order, and what you'll create in each.
Then stop and wait for me to type "go" (or answer your questions).

STEP 2: AFTER I TYPE "go", BUILD PHASE 1
- Apply any doc fixes I approved, then create branch feat/phase-1.
- Do TASK-001 to TASK-011 in order. For each task:
  READ the relevant doc sections → PLAN briefly (in your reply, no need to wait) → IMPLEMENT
  → TEST (pnpm typecheck && pnpm lint && pnpm test && pnpm build, plus the tests TEST_PLAN
  names) → fix every failure → COMMIT "feat(task-NNN): …" → mark it [x] in TASKS.md →
  update docs/MEMORY.md.
- The schema, RLS and seed in DATABASE.md are pre-approved for TASK-003 to TASK-005. Still stop
  and ask me before you deviate from any doc, add a paid service, or do anything that could
  lose data.
- If .env.local is missing values when you reach TASK-002, finish what you can without them,
  then stop and tell me exactly which values to add and where to find them in Supabase.
- Never weaken or delete tests to make them pass, never print or commit secrets, and never touch
  production.
- If this session's context gets large, finish and commit the current task, update MEMORY.md,
  and tell me to start a new session with docs/PROMPTS.md P1.

STEP 3: END OF PHASE 1
Report:
1. Tasks completed, with a one-line summary each.
2. Test results.
3. How I run the app locally, and the seed login for each role.
4. A manual test checklist for me at 360px and on desktop.
5. Any open issues.
6. The next task (TASK-012) and the exact P2 prompt to paste for it, filled in from
   docs/PROMPTS.md.
Then push the branch and stop.
