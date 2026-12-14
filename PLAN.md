# Version 1 Plan (draft, waiting for your "yes")

## 1. Database design

Think of each table as a notebook page with fixed columns.

| Table | What it holds | Key fields |
|---|---|---|
| accounts | One row per salon business | id, name, created_at |
| account_members | Who may use which salon | account_id, user_id, role (owner now; staff later) |
| branches | Salon locations (1 for now) | id, account_id, name, phone, address |
| services | Haircut, facial, etc. | id, account_id, name, length_minutes, price_paise (optional) |
| customers | People who book | id, account_id, name, phone, note, consent_at, consent_purpose, erased_at |
| bookings | Appointments | id, account_id, branch_id, customer_id, service_id, starts_at, ends_at, note, status (booked / cancelled / done / no-show) |
| booking_history | Every change to a booking | id, account_id, booking_id, changed_at, changed_by, old time, new time, old status, new status |

How they connect:
- A salon (account) has branches, services, customers and members.
- A booking joins one customer + one service + one branch, all from the same salon.
- Every change to a booking adds a row to booking_history, so the old time is never lost.

How privacy works:
- Every row carries account_id (the salon it belongs to).
- The database itself checks every read and write: "Is this signed-in person a member of this salon?" If not, the row is invisible and cannot be changed. This is row-level security. Hiding buttons on screen is not enough, so we don't rely on it.
- Links between tables also carry account_id, so a booking in salon A cannot point at a customer in salon B, even by mistake.
- booking_history is written by the database automatically, so the app cannot skip it.
- An automated privacy test signs in as test salon A and tries to read and change salon B's data. It must fail every time. We run it after every database change.

Built for scale later: account_id and branch_id on every row, plus a search index on (branch, start time). 2 million bookings is small for this database.

Other details:
- Times are stored in universal time and shown as Indian time (DD/MM/YYYY, 12-hour).
- Money is stored in paise (₹1 = 100 paise) so totals never round wrongly.
- Erasing a customer wipes their name, phone and note. It keeps the booking rows (with no personal details) for the salon's records.

## 2. Version 1 steps

| Step | What you will be able to do | How we test |
|---|---|---|
| 0. Setup | Open a blank home page on your phone from a web link | Lint, type-check, build pass; database-connection script says OK; page opens on phone |
| 1. Data and privacy | Nothing visible yet; the database is ready and locked | Privacy test: salon A cannot read or change salon B's data |
| 2. Sign-in and salon setup | Create an account and sign in with email and password; enter salon name, branch and services | Second test account sees only its own salon |
| 3. Customers | Add a customer; search by name or phone | Unit tests for phone cleanup; find a saved customer in seconds |
| 4. New booking | Pick customer (or add new inline), service, date, time, length, note; see a warning on clashes | Overlap unit tests; time yourself: under 30 seconds |
| 5. Today and upcoming | See bookings by day, in time order | Tests for day grouping in Indian time, including around midnight |
| 6. Change or cancel | Move or cancel a booking | List updates; old time is in history |
| 7. WhatsApp | Tap a button and WhatsApp opens with a ready message | Unit test for message text; on your phone, correct name, date and time |
| 8. Consent and deletion | Tick consent (date saved); erase a customer's details | Test: consent date saved; after erase, name and phone are gone |
| 9. Install on phone | Add the app to your home screen; open it from the icon | Install on your phone |

## 3. Accounts and cost

| Account | Needed for | Cost now | Cost before first paying salon |
|---|---|---|---|
| GitHub | Code storage | Free (you already have the `salon-app` repo) | Free |
| Supabase TEST | Database while building (Mumbai region) | Free | Free |
| Supabase LIVE | Real salon data | Free while only you use it | Pro, $25/month (about ₹2,200). Free projects pause after 1 week idle and have no backups |
| Vercel | Puts the app online | Free (Hobby) | Pro, $20/month (about ₹1,700). Hobby is for non-commercial use |
| Domain name (optional) | e.g. yoursalonapp.in | Not needed | About ₹800–1,000/year |

## 4. Risks and suggested changes
1. **Overlap: warn, don't block.** Salons sometimes run two customers at once. I suggest a warning with "Book anyway".
2. **Under 30 seconds** needs "add new customer" inside the booking screen, not a separate trip. Included in step 4.
3. **Email and password sign-in** (changed from Google on 13/12/2026, simpler for a college project). "Confirm email" is off on TEST because Supabase's free email sender allows only a few emails an hour. No "forgot password" yet for the same reason.
4. **LIVE must not stay on free plans** once a real salon depends on it: free projects pause, and there are no backups.
5. **Legal.** The salon collects its customers' data and you store it. You need a privacy notice and terms. Get legal advice under the DPDP Act before selling.
6. **The old build's extras** (GST, billing, staff) stay parked until you ask, as CLAUDE.md says.
7. **New tools for Step 0** (I'll confirm each at the time): Supabase's connection library (talks to the database) and the Supabase command-line tool (runs the numbered database-change files). I'll use npm, which is already installed, instead of the old pnpm.

## 5. Online booking by customers (approved 14/12/2026; Parts A-C built)

Moved in from the "Later" list at your request. Customers book themselves on a public page and confirm by email. Built in 3 parts, each with its own test, phone check and save. WhatsApp (step 7) waits until after.

### Part A: Opening hours and your public link
- **You can:** set opening hours for each day of the week (or "closed"), and copy your salon's public booking link, e.g. `.../book/glow-salon`.
- **Database change `0006`:** opening hours table (salon, branch, weekday, opens, closes); a unique link name for each salon; customers get an email field; bookings get "source" (you or online) and a new status "waiting" (not yet confirmed by email).
- **Tests:** privacy: one salon can't see or change another's hours. Unit: opening-hours checks.

### Part B: The public booking page (no sign-in)
- **Customer can:** open your link, pick a service, a day in the next 14 days, and a free time; then enter name, mobile, email and tick consent ("Your details are used only to manage your bookings at Glow Salon").
- **Free times** are worked out from opening hours, the service length and existing bookings. Times in the past are never offered.
- **Privacy:** the page never reads the tables directly. Two locked-down database actions give it only what it needs: salon name, services, and busy time ranges, never names or phone numbers. A third action saves the request: it re-checks that the time is still free and stores the booking as "waiting".
- **Spam protection:** at most 3 online bookings per email or phone per day at one salon; a hidden trap field that only bots fill in; waiting bookings expire after 30 minutes and free the time again.
- **Tests:** unit: free-time calculation (opening hours, lengths, clashes, past times, midnight). Privacy: a visitor still can't read any table; the public actions return no names or phones; spam limits work.

### Part C: Email confirmation
- **As built:** waiting requests live in their own table that nobody can read; the customer and booking are created only on confirmation; unconfirmed requests are deleted after 30 minutes (database job every 10 minutes); caps: 10 waiting per salon, 20 per hour, 3 per phone or email per day. The emailed link opens a page with a Confirm button.
- **Customer gets** an email: "Confirm your booking at Glow Salon: Haircut, Mon 15/12/2026, 10:30 AM" with a **Confirm my booking** button. Tapping it shows "Booking confirmed".
- **You see** confirmed online bookings in your list, marked **Online**. Waiting ones show as "Waiting for email" and disappear if not confirmed in 30 minutes.
- **The confirm link** holds a long random secret. Only a scrambled copy is stored, so even the database can't be used to make a working link. Each link works once and expires.
- **Email service:** Resend (free: 3,000 emails/month), called directly, with no new library. Until you buy a domain, it can only send to your own email address.
- **Tests:** privacy: a wrong, used or expired link confirms nothing. Browser: full flow using your own email.

### What you'll need to do
1. Create a Resend account and paste its key into `.env.local` and Vercel (I'll guide you click by click). This key is secret, so it is only used on the server.
2. Turn off Vercel's login wall for the `dev` version. Otherwise customers would see a Vercel login instead of your booking page. This version only has TEST data.

### Risks
- **The page is open to anyone on the internet.** The limits stop casual spam, not a determined attacker. Fake requests expire after 30 minutes.
- **The email check proves the email is real, not the phone number.**
- **Without a domain (about ₹800–1,000 a year), only your own email gets messages.** That's fine for building and the college demo.
- **Bookings you make yourself can still be outside opening hours.** That's on purpose, for special cases.
- **CLAUDE.md sections 4 and 6 change.** Customers get a public page, and online booking moves out of "Later". I'll update them when we start.