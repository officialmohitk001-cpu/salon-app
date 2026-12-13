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
