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
- Step 2, sign-in and salon setup (13/12/2026): email and password sign-up/sign-in/sign-out, salon setup (name, branch, phone), services (add, edit, turn off/on), home page. Migration `0005_create_salon.sql` (safe create-my-salon action, one salon per owner). Unit tests: 29. Privacy checks: 36. Tested every screen in the browser (errors keep typed values). Phone check passed (13/12/2026): two accounts each see only their own salon.
- Step 3, customers (13/12/2026): customers page with live search by name or any part of the phone number, add (name, mobile, note), edit, shared-phone warning (still saves; families share phones). No database change. Setup page now has Sign out. Unit tests: 39. Privacy checks: 36. Tested in the browser. Phone check passed (13/12/2026).
- Step 4, new booking (14/12/2026): one screen with customer search or new customer inline, service buttons (length fills in), Today/Tomorrow/date, 15-minute time list in 12-hour style, length, note. Clash warning with Book anyway (back-to-back is not a clash). Confirmation is read back from the database. No database change. Unit tests: 55. Privacy checks: 37 (added: cannot book with another salon's service or branch). Browser test: a booking took 22 seconds with slow automated clicks. Phone check passed (14/12/2026).
- Step 5, today and upcoming (14/12/2026): home page lists bookings for today and the next 7 days, grouped under each Indian day (Today / Tomorrow / weekday DD/MM/YYYY) in time order; cancelled hidden; empty-day messages. No database change. Unit tests: 58 (incl. 12:15 AM belongs to the right day). Browser test with mixed-order, past-midnight, cancelled and 8-days-ahead fake bookings. Phone check passed (14/12/2026).
- Step 6, change or cancel (14/12/2026): tap a booking to open it; move date/time/length/note with the same clash warning (Save anyway); cancel with a confirm step; history in plain words (booked, moved from/to, cancelled) read from the database's own record. Shared clash check for new and moved bookings. No database change. Unit tests: 64. Privacy checks: 38 (added: cannot move another salon's booking). Unknown or other salon's booking shows 404. Phone check passed (14/12/2026).
- Online booking plan approved (14/12/2026): customers book on a public page and confirm by email; built in Parts A, B, C before WhatsApp (see PLAN.md section 5). CLAUDE.md sections 4, 5 and 6 updated to match.
- Online booking Part A, opening hours and link (14/12/2026): migrations `0006_online_booking_setup.sql` (link name set by the database, opening hours table with privacy rules, customer email, booking source, "pending" status) and `0007_slug_trigger_definer.sql` (fix found by the privacy test). Settings page: opening hours per weekday (untick = closed, suggested hours until saved) and the salon's booking link with Copy. Unit tests: 69. Privacy checks: 43 (hours of another salon can't be read or changed; owners can't change the link name). Phone check passed (14/12/2026).
- Online booking Part B, public booking page (14/12/2026): migration `0008_public_booking.sql` with three public actions (salon info without customer data; busy times only; request_booking that re-checks service, 15-minute step, 14-day window, opening hours, clashes under a lock, max 3 online requests per phone or email per day, and never changes an existing customer unless phone and email both match). Page `/book/<link>`: service, 14 days (closed days greyed), free times, name/mobile/email, consent, hidden bot trap. Requests are "pending" and hold the time for 30 minutes; owner sees "Waiting for email", can cancel; owner clash warnings count them. Unit tests: 76. Privacy checks: 60. Browser test as a signed-out visitor. Vercel login wall turned off for test versions (by clicking, 14/12/2026). Phone check in a private tab passed (14/12/2026).
- Online booking Part C, email confirmation (14/12/2026): migration `0009_email_confirmation.sql` (requests kept in their own table nobody can read; customer and booking created only on confirmation; one-time secret link stored only as a hash; caps: 10 waiting per salon, 20 per hour, 3 per phone/email per day; owner sees held times without names) and `0010_expire_requests.sql` (expired confirm deletes the request instead of failing, which had undone the delete; database job deletes unconfirmed requests every 10 minutes). Email through Resend's web API (no library); link opens a page with a Confirm button (email scanners can't confirm by opening it); if the email can't be sent, the request is deleted at once. Emailed links use only fixed settings (security review: never request headers). Unit tests: 80. Privacy checks: 66. Browser test: full flow, Resend accepted the email. Phone check passed (14/12/2026): online booking done-when met (customer books on the public page, confirms by email, booking shows in the owner's list marked Online).
- Fixed the 3 gaps noted in Part B (customer records before confirmation, spam cap per salon, expired requests).
- Step 7, WhatsApp (14/12/2026): green "Send on WhatsApp" button after making a booking and on each active booking's page. Opens wa.me with "Hi Priya, your Haircut at Glow Salon is confirmed for Mon 14/12/2026 at 10:30 AM. See you soon!"; the owner presses send. No mobile saved: link to the customer instead. No database change, no library. Unit tests: 83. Phone check passed (14/12/2026).
- Step 8, consent and deletion (14/12/2026): required consent tick when the salon adds a customer (Customers and inline in New booking), saved with date and reason; older customers show "No consent recorded" with a tick to add it; "Consent given DD/MM/YYYY" on each card. "Erase personal details" with a confirm step wipes name, mobile, email and note; bookings stay as "Erased customer", hidden from search and WhatsApp. Migration `0012_erase_customer.sql`: once erased, details can't be written back. Cancel and erase share one confirm button. Privacy checks: 69 (erase, can't un-erase, other salon can't erase). Browser test including the server refusing a missing consent tick. Phone check passed (14/12/2026).
- Step 9, install on phone (14/12/2026): app description file (`src/app/manifest.ts`: name, full screen, opens at bookings, 192/512 icons), iPhone settings and theme colour; scissors icon reused from the old build (`feat/phase-1`). Description and icons load even when signed out. No database change, no library. Unit tests: 84. Phone check passed (14/12/2026).
- **Version 1 complete on TEST (14/12/2026):** all 10 CLAUDE.md steps plus online booking, each checked on the phone.
- UI/UX Part 1 (14/12/2026): one colour style from the icon (plum, soft warm background, white cards); the font that was downloaded is now actually used (Arial before; unused second font removed); bottom menu (Bookings, New, Customers, Settings) on owner pages only; Services and Sign out moved to Settings; booking cards with large start time, coloured side strip (purple / blue Online / amber Time held) and booking count per day; grey placeholders while loading; purple keyboard outline, tick boxes and press feedback (off when the phone asks for reduced motion). No new library, no database change. Phone check passed (14/12/2026).
- UI/UX Part 2 (14/12/2026): New booking time is now buttons grouped Morning/Afternoon/Evening, with times that would overlap a booking or held request greyed and marked "booked" (still pickable; clash warning still shows); Book button stays above the menu while scrolling ("Book at 2:00 PM, 15/12"). Customer booking page: salon initial badge header, bar fixed at the bottom showing the choice so far ("Haircut · 15/12 · 3:00 PM") with Book. Unit tests: 86. No new library, no database change. Phone check passed (14/12/2026).
- Submission change 1 (14/12/2026): booking times every 30 minutes instead of 15 (owner time buttons: 34 instead of 68; customer page free times); customer booking page shows the next 7 days instead of 14. Opening hours can still be set to the quarter hour. Older bookings at :15/:45 still show correctly when moved. The server now refuses online requests outside the 30-minute steps or the 7 days (security review follow-up; only the server can send requests, so this is enforced). README updated.
- Submission change 2 (14/12/2026): new gear icon for Settings; Settings is a short list of rows that open on tap (Salon profile, Opening hours, Services, Online booking link); opening hours compact (one row per day); new Salon profile to edit salon name, address and phone (booking link unchanged). No database change. Unit tests: 87.

## Next
- Logo upload plan (needs a database change)
- Going live (only with your permission), in this order: back up LIVE, run database changes on LIVE, push code to main, check on phone.
- Optional before real public use: free bot check (Cloudflare Turnstile)
- Owner's own bookings may still use any 30-minute time, including outside opening hours (on purpose).

## Settings changed by clicking (not in migrations)
- TEST Supabase: Authentication > Email > "Confirm email" is OFF (13/12/2026).
- Vercel: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY set for Preview only (13/12/2026). Database address is never put on Vercel. The secret key is on Vercel as a server-only, Sensitive setting (from 14/12/2026, needed by the server-only request action); it never reaches the browser.
- Vercel: Deployment Protection > Vercel Authentication ("Require Log In") turned OFF (14/12/2026), so the public booking page opens for anyone. The dev version (TEST data) is public.
- Resend account created with the owner's own email (14/12/2026); key in .env.local and in Vercel as RESEND_API_KEY (Preview only, Sensitive). Without a verified domain, Resend only delivers to that one email.

## Problems
- Fixed (security review of 0009, 14/12/2026): visitors could call "request a booking" directly, read the secret confirm code and skip the email check. Migration `0011_server_only_requests.sql`: only the server (secret key, server-only) may request or withdraw. Privacy test proves visitors and owners are refused and get no code.
- Open, optional (security review): someone could block a salon's online booking for 30 minutes with 10 fake requests, or trigger confirmation emails to other addresses. Proper fix: free bot check (Cloudflare Turnstile). Needed before real public use, optional for the college demo.
- Fixed: direct database address stopped connecting (needs IPv6). SUPABASE_DB_URL now uses the Session pooler address, which works on any network.
- Fixed: first Vercel build failed ("No Output Directory named public") because the project was imported from empty `main`; added vercel.json with framework nextjs.

## Lessons
- Windows PowerShell 5 adds an invisible marker (BOM) when saving UTF-8 files; write files with Node or `-Encoding ascii` instead.
- `db:push` encodes symbols (@ / #) in the database password itself; no need to edit the address.
- React form actions wipe what was typed after an error; ActionForm submits with onSubmit instead so typed values stay.
- In a database function, raising an error undoes everything the function did before it (so a delete followed by an error deletes nothing). Return a result instead when the earlier change must stay.
- Build links in emails from fixed settings, never from request headers (they can be faked).
- If the local test server shows old styles after a colour change, stop it, delete the .next folder and start it again (the real build was fine).
- Every new table needs: row-level security, `revoke ... from anon, authenticated`, explicit grants, and an entry in the privacy test's TABLES list (it is hard-coded, so a missed table goes untested).
