# Salon management web app — MVP product spec (PRD)

Dec 10, 2026 · @Mohit Kumar

## Overview

**Version 1 is a browser-based app that lets an Indian salon take bookings, run its staff calendar, keep client records and issue GST bills. It also sends WhatsApp reminders and rebooking nudges automatically.** The goal is to replace the paper register + WhatsApp chats + calculator that most salons run on today.

- **Customer:** independent salons and small chains in India with 3–15 chairs (unisex, women's, barbershops, nail/skin studios).
- **Core promise:** "Fewer no-shows, more repeat clients, clean GST bills, without changing how your clients talk to you (WhatsApp)."
- **MVP goal:** 20 salons using it daily within 3 months of launch. At least 10 of them should pay, and no-shows at pilot salons should fall measurably.
- **Platform:** a responsive web app that works on a laptop at the front desk and on a phone. No app-store install in version 1; it can be added to the home screen as an installable web app (PWA).
- **Language:** English UI at launch, with Hindi as the first added language. Client-facing WhatsApp messages in English and Hindi from day one.

## Scope changes (2026-12-10)

**These decisions override anything below that says otherwise.**

- **AI booking assistant: dropped.** Clients book on the public booking page.
- **WhatsApp messages: set aside for later.** Confirmations, reminders and bills go by email first, so clients need an optional email field.
- **Mobile OTP login: set aside for later.** Owners and staff log in with email + password.

## MVP scope

**Version 1 does four jobs well: book, remind, bill, remember the client.** Everything else waits until 20 salons use it daily.

| In version 1 | Not in version 1 (later) |
| --- | --- |
| Online + walk-in + phone appointments | Consumer marketplace / discovery app |
| Staff calendar with services, durations, breaks, leave | Payroll and attendance |
| Client profiles with visit history, notes, preferences | Loyalty points and referral programmes |
| Billing with GST invoice, discounts, split payment (cash / UPI / card) | Online payment gateway beyond UPI deposit links |
| WhatsApp booking confirmations, reminders, "due for next visit" nudges | Bulk marketing campaigns |
| AI WhatsApp assistant that answers availability and books slots (owner-approved at first) | AI voice calls |
| Packages/memberships: simple prepaid packages only | Complex memberships, gift cards |
| Basic reports: daily sales, staff-wise revenue, no-shows | Inventory, purchase orders, product stock |
| Single location, with multi-location ready in the data model | Multi-branch dashboard and franchise controls |
| Staff commission calculation (simple % per service) | Advanced incentive rules, targets |

## Users and roles

**Four roles, and only the owner sees money totals and settings.**

| Role | Uses it on | Can do | Cannot do |
| --- | --- | --- | --- |
| Owner / manager | Laptop + phone | Everything: settings, services, prices, staff, reports, refunds, approve AI bookings | — |
| Receptionist | Front-desk laptop or tablet | Book, reschedule, check in, bill, add clients, take payments | Change prices, delete bills, see salon-wide revenue reports |
| Stylist / staff | Own phone | See own schedule, mark service started/done, add client notes, see own commission | See other staff earnings or edit bills |
| Client | WhatsApp + a booking web page | Book, reschedule, cancel within policy, get reminders and bills | Log in to the app (no client account in version 1) |

**Login:** email + password for owner and staff. The email is confirmed once with a 6-digit code; the same step resets a forgotten password. Mobile OTP may come later. Each salon gets one account; staff are invited by the owner.

## Appointments and staff calendar

**The calendar is the screen the salon lives in all day. It must load in under 2 seconds and make a booking in 3 taps.**

**Requirements**

1. Day view with one column per staff member; week view per staff member. Colour by status: booked, confirmed, checked in, in service, completed, no-show, cancelled.
2. Create a booking: pick client (search by name or phone) or add new → pick services (multiple allowed) → pick staff (or "any available") → pick time. Duration fills automatically from the service.
3. Drag and drop to move or resize an appointment. Clash warning if the staff member is already busy.
4. Walk-ins: one tap creates a booking "now" with the first free staff member.
5. Staff working hours, weekly offs, breaks and leave block the calendar automatically.
6. Optional buffer time per service (e.g., 10 minutes after hair colour for cleanup).
7. Online booking page (one link per salon, shareable on Instagram/Google): shows services, prices and open slots, and books into the same calendar.
8. Deposit option: owner can require a UPI advance (fixed ₹ or %) for chosen services or for clients with past no-shows.
9. Cancellation policy text set by owner, shown at booking and in reminders.
10. Status changes are logged: who changed what, when.

**Acceptance checks**

- [ ] Two receptionists cannot double-book the same staff slot at the same moment.
- [ ] A booking made on the online page appears on the front-desk calendar within 5 seconds.
- [ ] Marking "no-show" adds a flag to the client's profile.

## Client records

**Every client is identified by mobile number. One profile per number, never duplicates.**

1. Profile fields: name, mobile (unique), gender (optional), birthday and anniversary (optional, for offers), notes, tags (e.g., VIP, bridal).
2. Visit history: every appointment and bill, services, staff who served, amount paid.
3. Service notes per visit: e.g., hair colour formula, skin type, allergies. Visible to staff when that client is booked.
4. Automatic stats: total visits, total spend, average bill, last visit date, no-show count, favourite stylist.
5. "Due for next visit": each service has a typical return interval (haircut 30 days, colour 45 days, facial 30 days). The client is flagged when overdue, which drives WhatsApp nudges.
6. Import: upload an Excel/CSV of existing clients, or paste a contact list. Duplicates by phone number are merged.
7. Consent: WhatsApp opt-in recorded with date and source. Clients can reply STOP to opt out. Required under Meta's rules and India's DPDP Act 2023.
8. Search by name or last 4 digits of mobile.

## Billing and GST invoices

**Salon services in India are taxed at 5% GST without input tax credit since 22 September 2025 (down from 18%). Products sold over the counter keep their own rates, mostly 18%. Tax rates must therefore be set per item, never hard-coded.**

**GST rules the app must follow** (confirm with a CA before launch):

| Item | Rule for version 1 |
| --- | --- |
| Service GST rate | Default 5%, no ITC. SAC 999721 (hairdressing/barber), 999722 (cosmetic, manicure, pedicure), 999729 (other beauty) |
| Retail products | Rate and HSN code set per product; most cosmetics 18% |
| Unregistered salons (turnover under ₹20 lakh) | Can't charge GST: a "No GST" mode issues a plain bill of supply |
| Intra-state vs inter-state | Split into CGST + SGST (e.g., 2.5% + 2.5%); IGST is rarely needed for walk-in services |
| Prices | Owner chooses tax-inclusive or tax-exclusive pricing for the menu |

**Bill requirements**

1. Bill from an appointment in one tap, or a quick bill for walk-in or product-only sales.
2. Line items: services and products, quantity, staff per line (for commission), line discount, bill discount (₹ or %), coupon.
3. Payment modes: cash, UPI (QR shown on screen), card (recorded manually), prepaid package balance; split payments allowed.
4. Invoice shows: salon name, address, GSTIN, invoice number (sequential per financial year, no gaps), date, client name and mobile, SAC/HSN per line, taxable value, CGST/SGST, total.
5. Bill delivered by WhatsApp as a PDF/link; thermal printer (58/80 mm) printing optional.
6. Cancellation creates a credit note; bills are never deleted.
7. Daily closing report: totals by payment mode, cash in hand, discounts given, GST collected. Export for the accountant (Excel), with GSTR-1 friendly summaries.
8. Prepaid packages: sell "5 haircuts for ₹1,500"; track remaining sessions; expiry date.

## WhatsApp reminders and AI booking

**This is the feature that sells the product. Messaging costs are tiny in India: utility messages (reminders, bills) cost roughly ₹0.12–0.15 each, and marketing messages about ₹0.86–1.09 each. Replies to a client who messaged first are free within 24 hours, up to Meta's monthly allowance.**

**Set-up:** use the official WhatsApp Business Platform (Cloud API) through a provider (BSP) such as Gupshup, Interakt or AiSensy. Each salon connects its own WhatsApp number in a guided setup. Never use unofficial WhatsApp Web automation: numbers get banned.

**Automatic messages (templates pre-approved by Meta)**

| Message | When | Category | Approx. cost |
| --- | --- | --- | --- |
| Booking confirmation + cancellation policy | On booking | Utility | ₹0.12–0.15 |
| Reminder with Confirm / Reschedule buttons | 24 h and 2 h before | Utility | ₹0.12–0.15 each |
| Bill / invoice link | On payment | Utility | ₹0.12–0.15 |
| "We missed you" after a no-show, with rebook link | Same day | Utility or marketing (Meta decides) | Up to ₹1.09 |
| "Due for your next visit" nudge | When overdue (see Client records) | Marketing | ₹0.86–1.09 |
| Thank-you + Google review request | 2 h after visit | Marketing | ₹0.86–1.09 |

**AI booking assistant**

1. Answers client messages on the salon's WhatsApp: services, prices, timings, location, open slots.
2. Books, reschedules or cancels by reading the live calendar. Supports English, Hindi and Hinglish.
3. **Approval mode (default for the first 2 weeks):** the AI drafts the booking and the owner or receptionist taps Approve. Later it switches to auto-book within rules (business hours, services allowed, max discount 0%).
4. Hands over to a human when unsure, when the client is angry, or for price negotiation. Staff reply from a shared inbox inside the app.
5. Never invents prices or services; answers only from the salon's service menu.
6. Every AI conversation and action is logged for the owner to review.

**Owner dashboard metric:** "₹ recovered this month": bookings from reminders, no-show rebooks and due-visit nudges. This number is the product's sales pitch.

## Screens

**Twelve screens make version 1. The first four are used all day; the rest are set-up or weekly.**

| # | Screen | Who | Purpose |
| --- | --- | --- | --- |
| 1 | Calendar (day / week) | Owner, reception | Book, move, check in, see the day |
| 2 | New / edit appointment | Owner, reception | Client, services, staff, time, deposit |
| 3 | Billing / checkout | Owner, reception | Items, discounts, GST, payment, send bill |
| 4 | WhatsApp inbox | Owner, reception | AI conversations, approvals, human replies |
| 5 | Clients list + profile | All staff (limited) | History, notes, due date, no-shows |
| 6 | My schedule (mobile) | Stylist | Own appointments, notes, commission |
| 7 | Dashboard | Owner | Today's sales, bookings, no-shows, ₹ recovered |
| 8 | Reports | Owner | Sales, staff revenue, commission, GST summary, exports |
| 9 | Services and prices | Owner | Menu, durations, tax rate, return interval |
| 10 | Staff | Owner | Profiles, hours, leave, roles, commission % |
| 11 | Settings | Owner | Salon details, GSTIN, invoice series, WhatsApp connection, policies, AI rules |
| 12 | Public booking page | Clients | Choose service, stylist, slot; pay deposit |

## Data model

**Every record carries a salon ID, so one database safely serves many salons (multi-tenant). Each salon only ever sees its own data.**

| Table | Key fields | Links to |
| --- | --- | --- |
| Salon | name, address, GSTIN, state, invoice prefix, tax mode, WhatsApp number, policies | Everything |
| Location | name, address, hours | Salon (one per salon in v1) |
| User (staff) | name, mobile, email (for login), role, working hours, commission %, active | Salon |
| Leave / break | staff, start, end, reason | User |
| Service | name, category, duration, price, SAC, GST %, buffer, return interval (days) | Salon |
| Product | name, price, HSN, GST % | Salon |
| Client | name, mobile (unique per salon), birthday, tags, notes, WhatsApp consent + date | Salon |
| Appointment | client, start, end, status, source (walk-in / phone / online / AI), deposit, created by | Client, Location |
| Appointment item | service, staff, start, duration, price | Appointment, Service, User |
| Invoice | number, date, client, subtotal, discount, CGST, SGST, total, status | Appointment (optional), Client |
| Invoice line | service or product, staff, qty, price, discount, tax | Invoice |
| Payment | invoice, mode (cash / UPI / card / package), amount, reference | Invoice |
| Package | name, sessions, price, validity; client package balance | Client, Service |
| Message | client, direction, template, text, status, cost, sent at | Client, Appointment |
| AI action | conversation, proposed action, approved by, result | Message, Appointment |
| Audit log | who, what, before/after, when | Any record |

## Tech stack and architecture

**Use proven, managed services so a small team can build it fast and run it cheaply. Nothing here needs servers you manage yourself.**

&#91;embedded content: system architecture · 8 parts, one database\]

Staff use the web app; clients reach the salon through WhatsApp or the booking page. Both paths read and write the same calendar in one database.

| Layer | Recommended choice | Why |
| --- | --- | --- |
| Web app | Next.js (React), installable as a PWA | One codebase for laptop and phone; large hiring pool in India |
| Backend + database | Supabase (Postgres, auth with email + password, file storage, row-level security per salon) | Managed, cheap at small scale, keeps each salon's data separate |
| Hosting | Vercel or similar, India/Singapore region | Fast page loads in India |
| WhatsApp | Official Cloud API via an Indian BSP | Template approval, number onboarding and local support |
| AI assistant | A hosted LLM API with strict tools (check slots, create booking) | No model training needed; answers only from salon data |
| Payments | Razorpay or Cashfree payment links / UPI | UPI deposits and status webhooks |
| Invoices | Server-generated PDF stored per invoice | Shareable link in WhatsApp, reprintable |

## Build plan, timeline and cost

**About 14 weeks from today to 20 pilot salons, and about ₹6–12 lakh if you hire a small freelance team.** These figures are my estimates for India in 2026; get 3 quotes.

**Phases**

1. **Weeks 1–2 · Validate by hand.** Act as the "AI receptionist" for 5–10 salons using WhatsApp Business and a Google Sheet. Measure no-shows before/after and bookings recovered. Collect their real service menus, bills and complaints.
2. **Weeks 3–4 · Design.** Clickable prototype of the 12 screens; test with 5 owners and 3 receptionists.
3. **Weeks 5–9 · Build the core.** Login, salon set-up, services, staff, calendar, clients, billing, GST invoice, reports.
4. **Weeks 10–12 · WhatsApp + AI.** BSP integration, templates approved by Meta, reminders, inbox, AI assistant in approval mode.
5. **Weeks 13–14 · Pilot.** 10–20 salons in one city, free for 60 days; weekly visits; fix the top issues.

**Three ways to get it built (you're non-technical)**

| Option | Cost (one-time) | Time | Risk | Best if |
| --- | --- | --- | --- | --- |
| Freelance team (1 full-stack dev + 1 designer part-time) | ₹6–12 lakh | 12–14 weeks | Medium: quality varies; you need a technical reviewer | You have savings and want to own the code |
| Agency (fixed scope) | ₹12–25 lakh | 10–14 weeks | Medium: change requests cost extra | You want one accountable vendor |
| Technical co-founder (equity) | Equity, little cash | 12–16 weeks | Finding the right person takes time | You plan to raise funding; investors prefer it |

**Monthly running costs at pilot stage (estimates)**

| Item | Monthly cost |
| --- | --- |
| Cloud hosting + database | ₹2,000–8,000 |
| WhatsApp BSP platform fee | ₹2,000–5,000 per number (some BSPs charge per salon) |
| WhatsApp messages | ₹200–800 per salon (pass to salons in pricing) |
| AI model usage | ₹300–1,000 per active salon |
| SMS OTP, domain, email | ₹1,000–2,000 |

**I can help with each step:** write the developer brief from this spec, make the clickable prototype, review quotes, or build a working first version with you.

## Success metrics and open questions

**The pilot succeeds if salons use it every working day and can see money it recovered.**

| Metric | Target by end of pilot |
| --- | --- |
| Salons using the calendar daily | 15 of 20 |
| Share of bills raised in the app (vs paper) | Over 80% |
| No-show rate at pilot salons | Down 30% vs their week-1 baseline |
| ₹ recovered per salon per month | Over ₹10,000 |
| AI bookings approved without edits | Over 85% |
| Salons willing to pay after the free period | 10 or more |

**Open questions**

- [ ] Pricing: flat monthly (₹999–2,499) or a lower base + fee on recovered bookings?
- [ ] Which city for the pilot, and which 20 salons?
- [ ] Which WhatsApp BSP (compare Gupshup, Interakt, AiSensy on per-salon fees and onboarding)?
- [ ] Do pilot salons mostly use the composition scheme, regular GST or no GST? Confirm invoice formats with a CA.
- [ ] Hindi UI at launch, or English first?
- [ ] Who builds it: freelancer, agency or co-founder?

## Sources

GST and WhatsApp rates as reported in December 2026; confirm GST treatment with a chartered accountant and current rates with your chosen BSP. Costs and timelines in this spec are estimates.

- [Meta: Pricing on the WhatsApp Business Platform](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)
- [AiSensy: WhatsApp Business pricing guide 2026](https://m.aisensy.com/blog/whatsapp-business-pricing/)
- [Monty Mobile: WhatsApp API pricing in India (INR rates)](https://montymobile.com/blogs/whatsapp-business-api-pricing-in-india-inr-rates-gst-and-the-2026-currency-migration-deadline)
- [TaxClue: GST on salon and beauty parlour services (5%, no ITC)](https://taxclue.in/guide/gst-on-beauty-parlour)
- [Tax Garden: GST on beauty salon services 2026](https://taxgarden.in/blog/gst-on-beauty-salon-parlour-spa-services-india-2026)
- [IndiaFilings: SAC codes for beauty parlour services](https://www.indiafilings.com/learn/gst-rate-for-beauty-parlour-gyms-and-healthcare-services)
