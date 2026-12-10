# Salon Manager

A web app for Indian salons (3-15 chairs): bookings, staff calendar, client records, GST bills and online booking.
It works on phones and laptops.

**Status: Phase 1 of 7 is built** (login and salon setup), and Phase 2 has started with the client list. There is no
calendar or billing yet.

## Read in this order

| Document | What it answers | For |
| --- | --- | --- |
| [docs/handover/STATUS.md](docs/handover/STATUS.md) | What works, what doesn't, what comes next | Everyone |
| [docs/handover/SETUP.md](docs/handover/SETUP.md) | How to run it on a new computer or a new Supabase account | Whoever sets it up |
| [docs/handover/HOW-IT-WORKS.md](docs/handover/HOW-IT-WORKS.md) | Folders, database, roles, privacy | Developers |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Every decision and why | Everyone |
| [docs/handover/WORKLOG.md](docs/handover/WORKLOG.md) | What was done, in order, and problems found | Everyone |
| [docs/handover/PHASE-2-PLAN.md](docs/handover/PHASE-2-PLAN.md) | What is being built now | Everyone |
| [docs/PRD.md](docs/PRD.md) | The full product plan | Everyone |
| [CLAUDE.md](CLAUDE.md) | Rules for anyone (or any AI) writing code here | Developers |

Screenshots are in [docs/handover/screens](docs/handover/screens).

## Quick start (already set up on this computer)

```
pnpm dev
```

Open http://localhost:3000 and log in with `owner@glow.test`, password `glow-demo-123`.
