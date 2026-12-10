# Test plan

> What "working" means. Each TASK in TASKS.md points to sections here. Business-critical paths
> first; coverage percentage is not a goal.

## 1. Layers
| Layer | Tool | What |
|-------|------|------|
| Unit | Vitest | Pure logic in `lib/`: money, GST, numbering format, availability, dates, phone, WhatsApp/UPI links |
| Integration | Vitest + `salon-dev` test schema | Server actions with a real DB: permissions, transactions, concurrency, RLS |
| E2E | Playwright (mobile Chrome 360×780 + desktop 1280×800) | Core journeys J1–J10 |
| Manual | You, at a real counter | Speed, feel, printing, WhatsApp, real phones |

Commands per task: `pnpm typecheck && pnpm lint && pnpm test && pnpm build` (+ `pnpm test:e2e`
when a journey changed).

## 2. Unit: must-have cases

### 2.1 GST (`lib/gst.ts`): expected values
| Case | Taxable | CGST | SGST | Line total |
|------|--------:|-----:|-----:|-----------:|
| ₹499 service, 5%, inclusive | 475.24 | 11.88 | 11.88 | 499.00 |
| ₹499 service, 5%, exclusive | 499.00 | 12.48 | 12.48 | 523.96 |
| ₹1,499 service, 5%, inclusive | 1,427.62 | 35.69 | 35.69 | 1,499.00 |
| ₹2,999 service, 5%, inclusive (needs +0.01 adjustment) | 2,856.20 | 71.40 | 71.40 | 2,999.00 |
| ₹850 product, 18%, inclusive | 720.34 | 64.83 | 64.83 | 850.00 |
| ₹850 product, 18%, exclusive | 850.00 | 76.50 | 76.50 | 1,003.00 |

- Mixed exclusive bill: ₹499 @5% + ₹850 @18% = 1,526.96 → round-off +0.04 → **₹1,527.00**.
- 10% bill discount on an inclusive ₹499 @5% + ₹850 @18% bill: discount ₹134.90 split
  ₹49.90 / ₹85.00 → lines ₹449.10 (taxable 427.72, 10.69 + 10.69) and ₹765.00 (taxable
  648.30, 58.35 + 58.35).
- Composition / unregistered: no tax lines; total = price − discount; correct doc type.
- Inter-state B2B: IGST = full rate, CGST/SGST = 0.
- Zero-price line, 100% discount, quantity > 1, many lines (sum of shares = discount exactly).
> These follow the rounding rule in PRD §9 (pending CA confirmation). If the CA changes the rule,
> update the PRD, then this table, then the code.

### 2.2 Document numbering (`lib/invoice-number.ts`)
Format `INV/26-27/00001`; length ≤ 16; FY from IST date (31 Mar 23:59 IST → 25-26; 1 Apr 00:00
IST → 26-27); prefix per doc type; rejects numbers > 99,999 with a clear error.

### 2.3 Availability (`lib/availability.ts`)
Salon closed/holiday → none · weekly off · leave · shift starts/ends mid-slot · break overlap ·
existing bookings + buffer · blocked time · "today" excludes past times (IST) · multi-service
total duration · "any stylist" picks the earliest qualified · stylist lacking the skill
excluded · slot interval 15 vs 30.

### 2.4 Others
Money: parse "1,23,456.50" ↔ 12345650 paise; formatting en-IN. Phone: 10-digit, +91, 0-prefix,
spaces → E.164; invalid rejected; `maskPhone`. GSTIN: valid/invalid checksum, state code match.
WhatsApp/UPI link encoding. Dates: business date in IST around midnight.

## 3. Integration: must-have cases
- **Permissions:** every action × role matrix from PRD §5 (allowed → ok; denied →
  FORBIDDEN).
- **Tenant isolation:** salon A can't read/update salon B records via any action (IDs
  swapped).
- **RLS (browser path):** salon A session gets 0 rows from salon B on every table; a stylist gets
  0 rows from clients/bills/payments; anonymous gets 0 rows everywhere.
- **Double-booking race:** 10 parallel bookings for the same stylist/slot → exactly 1 succeeds,
  9 get CONFLICT.
- **Numbering race:** 20 parallel finalisations → numbers 1..20, no gaps, no duplicates.
- **Immutability:** updating a finalised bill's lines/amounts fails at the DB level.
- **Idempotency:** the same `idempotencyKey` twice → one bill/payment.
- **Server recalculation:** a tampered client total/price is ignored at finalise.
- **Dues ledger:** part payment → due; collect → balance 0; write-off audit-logged.
- **Day-end:** expected cash = opening + cash sales + cash dues − cash refunds − petty; a
  second close is rejected; reopen owner-only.
- **Approval:** discount above the limit without approval → APPROVAL_REQUIRED; PIN lockout after
  5 wrong attempts.
- **Anonymise:** client PII removed, bills intact, audit entry written.

## 4. E2E journeys (Playwright)
| ID | Journey | Device |
|----|---------|--------|
| E1 | Login per role → correct nav; stylist can't open /reports | mobile |
| E2 | J1 walk-in bill: search last 4 digits → service → pay cash → finalise → print view | mobile |
| E3 | Split payment cash + UPI, then WhatsApp link opens with the correct text | mobile |
| E4 | J6 discount above limit → owner PIN → finalise | tablet |
| E5 | J2 queue → in service → done → bill prefilled | tablet |
| E6 | J3 create appointment → visible live in a second browser context | desktop |
| E7 | J4 online booking on mobile → appears on the staff calendar | mobile |
| E8 | J7 part payment → dues on profile → collect next visit | mobile |
| E9 | J8 day-end close with variance → owner review | mobile |
| E10 | J10 GST report export downloads with the correct totals for seeded data | desktop |

## 5. Responsive, accessibility, performance
- Widths: **360, 390, 768, 1024, 1280**. No horizontal scroll; primary action visible; tables
  become cards on mobile.
- axe check on key pages (POS, booking, calendar, dashboard): no serious/critical issues.
- Lighthouse mobile: POS and booking performance ≥ 90; accessibility ≥ 95.
- Client search < 200 ms on 1,000 clients; POS interaction latency < 100 ms locally.

## 6. Manual QA checklist (per phase)
- [ ] Real budget Android phone (Chrome) + a tablet at the counter
- [ ] Slow 3G throttle: draft survives a reload mid-bill; no duplicate on a double-tap Pay
- [ ] Thermal print on a real 58mm/80mm printer (or the browser print preview at that width)
- [ ] WhatsApp link opens the app with the right number and text
- [ ] UPI QR scanned by GPay/PhonePe shows the correct amount and payee
- [ ] Two devices: live updates for calendar/queue/approvals
- [ ] Every role's view checked; stylist sees masked phones only
- [ ] Loading, empty and error states seen on each new screen

## 7. Bug report format (use with PROMPTS.md P4)
ERROR (exact message/screenshot) · EXPECTED · ACTUAL · STEPS TO REPRODUCE · ROLE + DEVICE + URL ·
CONSTRAINTS (e.g. don't change the schema).
