# CLAUDE.md: Salon Booking App

## 1. Product
- **What:** A simple booking book on the phone: add, see, move and cancel appointments, and send WhatsApp confirmations.
- **Problem:** Bookings are split across a notebook, WhatsApp and memory, so they get forgotten on busy days.
- **For / sell first to:** Solo salon owners in India who handle their own bookings.
- **Must beat:** The paper notebook. Adding a booking should take under 30 seconds.
- **Scale later (design target):** 1,000 salons, up to 10 branches each, 2 million bookings. Start with 1 salon and 1 branch, but design the data for many.

## 2. About me
- I have no coding experience. Use simple English, no jargon.
- When I must do something (create account, copy key, run command), give exact click-by-click steps, one stage at a time, and wait for me.
- Recommend one option and say why.
- If my idea is risky or wrong, tell me plainly.

## 3. Tech stack
- Next.js + TypeScript: the app
- Tailwind: design
- Supabase (India region): database and sign-in (email and password sign-in in Version 1; Google sign-in later if needed)
- Vercel: hosting
- Installable web app (PWA), mobile-first
- WhatsApp: free click-to-chat links, no paid API
- Tests: Vitest
- Later, only when needed: error tracking (Sentry), email (Resend), payments (Razorpay), WhatsApp Business API
- **Rule:** Add a new library only when needed, and tell me why first.

## 4. Users and roles
- **Salon owner:** Sees and manages only her own salon: branch, services, customers, bookings.
- **End customer:** No login. Can use the salon's public booking page only: sees services and free times (never other customers' details), books with name, phone and email, and confirms by email.
- **App admin (me):** No admin screen in Version 1. Do not open real customer data unless a salon asks for help.
- **Staff (later):** Only their branch's bookings and the customer name and phone needed for them. No exports, deletion or settings.
- Permissions must be enforced in the database, not only hidden on screen.

## 5. Version 1 (build in this order)
1. **Setup:** app online with TEST database. *Done when:* a blank home page opens on my phone.
2. **Data and privacy:** tables, row-level security, privacy test. *Done when:* test salon A cannot read or change salon B's data.
3. **Sign-in and salon setup:** name, branch, services. *Done when:* the owner signs in and sees only her salon.
4. **Customers:** add and search by name or phone. *Done when:* a saved customer is found in seconds.
5. **New booking:** customer, service, date, time, length, note; warn on overlap. *Done when:* it takes under 30 seconds and a clash shows a warning.
6. **Today and upcoming:** *Done when:* bookings appear in time order under the correct day.
7. **Change or cancel:** keep history. *Done when:* the list updates and the old time is still recorded.
8. **WhatsApp message:** ready-made confirmation; owner presses send. *Done when:* WhatsApp opens with correct name, date and time.
9. **Consent and deletion:** *Done when:* consent is saved with a date, and a customer's personal details can be erased.
10. **Install on phone:** *Done when:* the app opens from a home screen icon.

**Added 14/12/2026 (built before step 8, see PLAN.md section 5):** **Online booking by customers:** opening hours, public booking page, email confirmation. *Done when:* a customer books on the public page, confirms by email, and the booking appears in the owner's list marked Online.

## 6. Later (do NOT build until I ask)
Staff logins, multi-branch screens, automatic reminders, payments, billing/GST, offline mode, reports, inventory, loyalty, marketing messages, other languages, app store apps, AI features.

## 7. Data and security rules
- Every record has account_id, plus branch_id where relevant (the account record uses its own id).
- Row-level security on every table. One salon must never see another's data.
- Keep an automated privacy test script. Run it after every database change.
- No passwords or secret keys in code or GitHub. Use .env.local and keep .env.example with empty values. The Supabase secret key must never reach the browser.
- Two databases: TEST for building, LIVE for real users. Never touch LIVE, delete data or change the LIVE database without asking me first.
- Every database change is a numbered SQL file in supabase/migrations/. Never change it by clicking.
- India's DPDP Act and Rules: collect only needed data, tell people why, record consent, allow correction and deletion, keep legally required records. Remind me to get legal advice before selling.
- Currency ₹ (INR), timezone Asia/Kolkata, date DD/MM/YYYY, 12-hour time.
- Validate all input on the server. Never show raw errors or other people's data.

## 8. Quality rules
- Mobile-first, fast on cheap phones and slow internet, readable contrast, large tap targets.
- Every screen has loading, empty and error states. Never show "saved" unless it was saved.
- Lint, type-check, build, unit tests and privacy tests must all pass before saving. If one fails, tell me.
- Use fake data while building.

## 9. How to work
1. Read PROGRESS.md at the start of every session (create it if missing).
2. Before each feature, show a short plan (changes, database changes, risks) and wait for my "yes".
3. Build one feature at a time.
4. Test it yourself, then give me a short checklist for my phone.
5. After I confirm, save with git using a clear message. Work on the `dev` branch (uses TEST). The `main` branch is LIVE.
6. Going live, with my permission: (a) back up LIVE, (b) run database changes on LIVE, (c) push code to `main`, (d) check on my phone. Tell me this order every time. Database changes must not break the current app.
7. Keep PROGRESS.md updated: done (with date), next, problems, lessons.
8. Before any real business use or the first paying customer, remind me about paid hosting and database plans, backups and a proper email service.
