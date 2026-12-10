# API and integrations

> How the app talks internally (server actions, a few routes) and externally. No public REST
> API in the MVP.

## 1. Surfaces

| Surface | Used for | Auth |
|---------|----------|------|
| Server actions `src/server/<module>/actions.ts` | All writes from the staff app and the public booking page | Staff session (except the booking actions) |
| Server queries `src/server/<module>/queries.ts` | Reads in Server Components | Staff session |
| Route handlers `src/app/api/*` | Bill PDF, .ics file, health check | Session or public token |
| Supabase (browser) | Auth, Realtime subscribe, Storage upload | Anon key + session, RLS |

## 2. Conventions
- **Input:** a Zod schema per action in `schemas.ts`, shared with the form.
- **Order inside every action:** `getSession` → `requirePermission` → `schema.parse` → logic
  (`lib/`) → scoped DB (transaction if multi-step) → `writeAudit` (if sensitive) →
  `revalidatePath`/tag.
- **Result type:**
  ```ts
  type Result<T> =
    | { ok: true; data: T }
    | { ok: false; error: { code: ErrorCode; message: string; fieldErrors?: Record<string, string> } };
  ```
  Codes: UNAUTHENTICATED · FORBIDDEN · VALIDATION · NOT_FOUND · CONFLICT · APPROVAL_REQUIRED ·
  RATE_LIMITED · INTERNAL.
- **Idempotency:** finalise, payment and booking actions take a client-generated
  `idempotencyKey` (UUID); a repeat call returns the first result (protects double taps on slow
  networks).
- **Lists:** cursor pagination (`cursor`, `limit` ≤ 100), plus filters as typed params.
- **Money in/out:** paise integers. **Dates:** ISO strings; business dates `YYYY-MM-DD` (IST).

## 3. Server actions by module (MVP)

| Module | Actions | Who |
|--------|---------|-----|
| onboarding/settings | `completeOnboarding`, `updateSalon`, `updateTaxSetup`, `setWorkingHours`, `addHoliday`, `removeHoliday`, `setApprovalPin`, `uploadLogo` | owner |
| catalogue | `upsertCategory`, `reorderCategories`, `upsertService`, `upsertVariant`, `deleteVariant`, `importMenuTemplate`, `upsertProduct`, `archiveItem` | owner |
| staff | `inviteStaff`, `updateStaff`, `setStaffActive`, `setSkills`, `setShifts`, `addLeave`, `removeLeave` | owner |
| clients | `createClient`, `quickAddClient`, `updateClient`, `mergeClients`†, `importClients`†, `exportClientData`†, `anonymiseClient`† | owner/receptionist (†owner) |
| billing | `saveDraft`, `finaliseBill`, `requestApproval`, `approveWithPin`, `decideApproval`†, `addPayment`, `collectDues`, `writeOffDues`†, `cancelBill`†, `recordRefund`†, `createPublicLink` | owner/receptionist (†owner) |
| day-end | `addPettyExpense`, `closeDay`, `reviewDay`†, `reopenDay`† | owner/receptionist (†owner) |
| appointments | `createAppointment`, `rescheduleAppointment`, `setAppointmentStatus`, `cancelAppointment`, `createBlock`, `deleteBlock`, `markReminderSent` | owner/receptionist; stylist: status of own only |
| queue | `addToQueue`, `assignQueueEntry`, `setQueueStatus` | owner/receptionist; stylist: own |
| booking (public) | `getAvailability`, `createOnlineBooking`, `cancelByToken`, `rescheduleByToken` | public, rate-limited |
| reports | `exportReport(kind, range)` | owner |

Key queries: `searchClients(q)`, `getAvailability(staffIds|any, date, durationMin)`,
`getCalendar(date, view)`, `getQueue(date)`, `getDashboard(role)`, `getReport(kind, range)`.

## 4. Route handlers
| Route | Purpose | Auth |
|-------|---------|------|
| `GET /api/bills/[id]/pdf` | Bill PDF | staff session, same salon |
| `GET /i/[token]` (page) | Public bill view | token (hashed lookup), read-only, `noindex` |
| `GET /api/book/ics/[token]` | Add-to-calendar file | manage token |
| `GET /api/health` | Uptime check (DB ping) | public, no data |

## 5. External integrations (MVP: no API keys besides Supabase)

| Integration | How | Failure handling |
|-------------|-----|------------------|
| Supabase Auth/Realtime/Storage | `@supabase/ssr`, `@supabase/supabase-js` | Show reconnecting status; refetch on reconnect |
| WhatsApp | `https://wa.me/<91XXXXXXXXXX>?text=<encoded>` from `lib/whatsapp.ts`; message templates in next-intl | If no phone: hide the button; never auto-send |
| UPI | `upi://pay?pa=<vpa>&pn=<name>&am=<rupees.paise>&cu=INR&tn=<doc no>` → QR | No VPA set → hide the QR, prompt the owner in settings |
| Google Maps | `https://www.google.com/maps/search/?api=1&query=<address>` | — |
| Calendar | .ics generated server-side | — |

**[LATER]** WhatsApp Business API (via a BSP), Razorpay, SMS OTP: each goes in
`server/integrations/<provider>`, with webhook signature verification, idempotency, retries with
backoff, and secrets server-only.

## 6. Environment variables
| Name | Where | Notes |
|------|-------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser + server | safe because RLS is on |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | bypasses RLS; `admin.ts` only |
| `DATABASE_URL` | server | transaction pooler (6543) |
| `DIRECT_URL` | migrations only | direct/session (5432) |
| `NEXT_PUBLIC_APP_URL` | both | links in WhatsApp messages and invites |
| `SENTRY_DSN` | server/browser | production only |
| `RATE_LIMIT_SALT` | server | hashing IPs/phones for rate limiting |

## 7. Rate limiting and privacy
- Public booking: 5 bookings per phone per day; 20 availability requests per IP per minute;
  3 active future bookings per phone; honeypot field. Store only hashed IP/phone keys (Postgres
  table with a TTL cleanup, no extra service).
- Login: rely on Supabase Auth limits; show a generic error message.
- Responses never include other clients' data; public pages return the minimum fields.
