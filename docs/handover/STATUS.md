# Status

Last updated: 10 December 2026.

## What works today

| Feature | Where |
| --- | --- |
| Log in and out with email and password | `/login` |
| First-time salon setup: name, address, state, GST or No GST, opening hours, weekly off | `/setup` |
| Edit salon details later | `/settings` |
| Services: price, duration, clean-up time, GST %, SAC code, return days, on/off | `/services` |
| Staff: role, working hours, commission %, on/off | `/staff` |
| Clients: list, search by name or mobile digits, add, edit, notes, tags, message consent | `/clients` |
| Import clients from a CSV file, Google Contacts export or pasted list, with a preview | `/clients/import` |
| Staff accept a salon's invite by tapping **Join** | `/setup` |
| Home page with a setup checklist | `/` |
| Privacy: one salon can never see another salon's data | Database |

## Demo accounts (test project only)

Password for all: `glow-demo-123`

| Email | Who |
| --- | --- |
| `owner@glow.test` | Owner of Glow Demo Salon |
| `reception@glow.test` | Receptionist (taps **Join** on first login) |
| `stylist@glow.test` | Stylist (taps **Join** on first login) |
| `new-owner@glow.test` | Owner of "Automatic Test Salon", which the browser tests created |

The demo salon has 3 staff, 10 services, 20 clients and 4 bookings. All names and numbers are made up.

## What does NOT work yet

1. **Real people cannot sign up or reset a password.** This needs an email service (SMTP). The screens are built, but the
   real email step has never been tested. See step 6 in [SETUP.md](SETUP.md).
2. **The app runs only on a computer, not on the internet.** Hosting on Vercel has not been set up.
3. **Not built:** calendar, client visit history, billing, invoices, packages, online booking page, payments, client emails,
   reports. Their database tables exist, but nothing can write to them yet.
4. **Not built:** installing the app on a phone's home screen, split shifts (a break in the middle of the day), and staff
   leave screens.

## Tests

| Check | Result on 10 Dec 2026 |
| --- | --- |
| `pnpm test` | 70 passed: privacy between salons, roles, clients, import, double-booking, GST details, form rules |
| `pnpm test:e2e` | 14 passed: real logins on the test project, at phone and laptop size |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Passed |

Not covered by browser tests: the email code screen beyond its first step, and editing salon settings.

## What comes next

1. Connect an email service.
2. **Phase 2:** clients and calendar. Steps 1 and 2 of 8 are done, see [PHASE-2-PLAN.md](PHASE-2-PLAN.md).
3. Phase 3: billing and GST invoices.
4. Phase 4: public booking page and UPI deposits.
5. Phase 5: emails to clients (confirmations, reminders, bills).
6. Phase 6: "₹ recovered" dashboard.
7. Phase 7: reports and polish.

Set aside for later: WhatsApp messages and mobile OTP login. Dropped: AI booking assistant.

## Questions still open

- Do the pilot salons use the GST **composition scheme**? Their bills need different wording. Ask a CA before Phase 3.
- Which email service? Which city and salons for the pilot? What price?
