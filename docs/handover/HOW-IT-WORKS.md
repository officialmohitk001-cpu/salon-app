# How it works

```
Phone or laptop browser  ->  Next.js app (server)  ->  Supabase (login + Postgres database)
```

The browser never talks to the database directly. The app's server does, using the logged-in person's own permissions.
The database decides what they may see, so a mistake in a screen cannot show another salon's data.

## Tools

Next.js 16 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Supabase, Zod (form checks), Vitest and Playwright (tests), pnpm.

This Next.js version differs from older ones. Its guides are in `node_modules/next/dist/docs`.

## Folders

| Path | What is inside |
| --- | --- |
| `app/login`, `app/setup` | Login, setting a password, first-time setup, joining a salon |
| `app/(app)` | Screens after login: home, clients, services, staff, settings |
| `components` | Shared form parts. `components/ui` is shadcn/ui |
| `lib/auth.ts` | Who is logged in. `requireMe()`, `requireFrontDesk()` and `requireOwner()` protect every page and save |
| `lib/validation.ts` | Rules for every form |
| `lib/clients.ts`, `lib/mobile.ts` | Client search, mobile number formats |
| `lib/import-clients.ts` | Reads CSV files and pasted lists |
| `lib/money.ts` | Rupees to paise and back |
| `lib/i18n/index.ts` | Every word on screen, ready for Hindi |
| `lib/supabase/server.ts` | The database connection |
| `proxy.ts` | Sends visitors who are not logged in to `/login` |
| `supabase/migrations` | The database, as numbered files applied in order |
| `supabase/seed.sql` | Demo data |
| `supabase/config.jsonc` | Supabase login settings |
| `tests` | Rule and database tests. They run the real migrations in a small in-memory Postgres |
| `e2e` | Browser tests |

## Database tables (21)

| Group | Tables |
| --- | --- |
| Salon | `salons`, `locations` |
| People | `staff`, `staff_commissions`, `staff_hours`, `staff_leave` |
| Menu | `services`, `products`, `packages` |
| Clients | `clients`, `client_packages` |
| Bookings | `appointments`, `appointment_items` |
| Money | `invoices`, `invoice_lines`, `payments`, `credit_notes`, `invoice_counters` |
| Records | `messages`, `ai_actions` (unused), `audit_log` (nothing is written to it yet) |

Conventions:

- **Money** is whole paise: ₹600.50 is `60050`.
- **Percentages** are hundredths: 5% is `500` (columns ending in `_bps`).
- **Times** are stored in UTC and must be shown in India time.
- **Mobiles** are stored as `+91XXXXXXXXXX`.
- **Weekdays:** 0 is Sunday.

## Who can do what

| | Owner | Receptionist | Stylist |
| --- | --- | --- | --- |
| Change salon, services, staff | Yes | No | No |
| See services and prices | Yes | Yes | Yes |
| See staff | All | All | Only self |
| See commission % | All | Only own | Only own |
| Add and edit clients | Yes | Yes | No |
| See clients and bookings | All | All | Only those booked with them |
| See bills and payments | Yes | Yes | No |

This is what the database allows today. Booking and bill screens are not built yet, and stylists have no client screen yet.

## Privacy rules

1. Every table has Row Level Security on. Visitors who are not logged in get nothing.
2. Nothing can be written unless a migration allows it. Today that is salon setup and clients.
3. Every link between tables includes the salon, so a record cannot point at another salon's data.
4. A salon can invite an email, but only that person can accept.
5. A deactivated person loses access at once. A changed email needs a new invite.
6. Owners cannot change their own role, email or status, so a salon always keeps an owner.

A new table needs Row Level Security, its policies, and a row in `createSalon()` in `tests/db/isolation.test.ts`. That test
then checks it for leaks.

## Functions in the database

| Function | What it does |
| --- | --- |
| `save_salon` | Creates the caller's salon, or updates it if they own one |
| `save_staff` | Saves a person, their commission and hours together |
| `my_invites`, `accept_invite` | Shows and accepts invites for the caller's confirmed email |
| `known_mobiles`, `import_clients` | Checks a list against existing clients, then adds new ones and fills empty details |

Double-booking is blocked by the database rule `no_double_booking`, including clean-up time. Cancelled and no-show bookings
free the slot.

## Things a developer should know

- Forms use `onSubmit`, not `<form action>`, because React clears the fields after an error otherwise.
- The database API returns `staff_commissions` as a list, even though there is at most one row per person.
- Client search is a server call, not a `?q=` address, so names and numbers stay out of logs and browser history.
- The database itself stamps the date and source of message consent.
- `saveError()` logs only the error code, because the full message can contain client data.
