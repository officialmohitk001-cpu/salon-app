# Decisions

- 2026-12-10: Online Supabase project `salon-dev` instead of local Supabase (laptop has 8 GB RAM, no Docker). Demo data only; real salons get a separate project without the demo accounts.
- 2026-12-10: Database tests run in an in-memory Postgres (PGlite) against the real migrations, so `pnpm test` needs no internet, Docker or keys.
- 2026-12-10: Every foreign key includes `salon_id`, so one salon's record cannot link to another salon's.
- 2026-12-10: Nothing is writable unless a migration allows it. Phase 1 allows salon setup only; bookings, clients and billing open up with their own phases.
- 2026-12-10: Percentages are stored as whole basis points (5% = 500), like money in paise, to avoid rounding errors.
- 2026-12-10: Staff join by accepting an invite, matched on their confirmed login email. (Replaces mobile OTP, which is set aside.) A person works at one salon at a time.
- 2026-12-10: "First time" and "forgot password" are one flow: email, code, new password. Only someone who can read the inbox can ever set its password, so nobody can claim a colleague's invite.
- 2026-12-10: Staff email is optional; people without one still appear on the calendar but cannot log in.
- 2026-12-10: AI assistant dropped. The unused `ai_actions` table and `ai` booking source stay in the schema for now; they are empty and harmless.
- 2026-12-10: Commission is one % per staff member, stored apart from `staff` so colleagues cannot see it.
- 2026-12-10: Stylists see only their own schedule and clients booked with them.
- 2026-12-10: All Supabase calls happen on the server; the browser never receives a Supabase key.
- 2026-12-10: The 6-digit code email is switched off until an email service (SMTP) is connected, because the Supabase free plan refuses custom emails. Until then only the demo accounts can log in.
- 2026-12-10: Handover documents live in `docs/handover`. Update STATUS.md and WORKLOG.md at the end of every phase.
