# Decisions

- 2026-12-10: Online Supabase project `salon-dev` instead of local Supabase (laptop has 8 GB RAM, no Docker). Demo data only; real salons get a separate project without the fixed test login codes.
- 2026-12-10: Database tests run in an in-memory Postgres (PGlite) against the real migrations, so `pnpm test` needs no internet, Docker or keys.
- 2026-12-10: Every foreign key includes `salon_id`, so one salon's record cannot link to another salon's.
- 2026-12-10: Nothing is writable unless a migration allows it. Phase 1 allows salon setup only; bookings, clients and billing open up with their own phases.
- 2026-12-10: Percentages are stored as whole basis points (5% = 500), like money in paise, to avoid rounding errors.
- 2026-12-10: One mobile number belongs to one active salon. Staff are linked the first time they log in with the number the owner added.
- 2026-12-10: Commission is one % per staff member, stored apart from `staff` so colleagues cannot see it.
- 2026-12-10: Stylists see only their own schedule and clients booked with them.
- 2026-12-10: All Supabase calls happen on the server; the browser never receives a Supabase key.
