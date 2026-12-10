# Design system

> **How it should look and feel.** Every screen follows this file. Reusable rules, not one-off
> styling. Tokens live in `tailwind.config` / CSS variables. Don't hard-code colours or sizes in
> components.

## 1. Direction
A **calm, premium-feeling tool that's fast at the counter.** Warm neutrals and one confident
brand colour, reflecting the salon world without being decorative. It should feel like a
well-made POS, not a generic SaaS dashboard: dense where staff work (POS, calendar), spacious
where owners read (dashboard).

**Principles**
1. **Speed over beauty at the counter.** Fewest taps; primary action always visible; no modals
   inside modals.
2. **Thumb-first.** Key actions sit in the bottom half on phones.
3. **Numbers are sacred.** Money is right-aligned, tabular, and never truncated.
4. **One primary action per screen.**
5. **Calm by default, loud only for problems** (dues, variance, approvals, conflicts).

## 2. Colour tokens

| Token | Value | Use |
|-------|-------|-----|
| `--bg` | `#FAF8F6` | App background (warm off-white) |
| `--surface` | `#FFFFFF` | Cards, sheets, inputs |
| `--surface-2` | `#F3EFEB` | Subtle fills, table stripes, selected rows |
| `--border` | `#E7E2DD` | Dividers, input borders |
| `--text` | `#1C1917` | Primary text |
| `--text-muted` | `#6B625B` | Secondary text (meets AA on bg and surface) |
| `--primary` | `#6D2E5C` | Brand plum: primary buttons, active nav, focus |
| `--primary-hover` | `#5A2550` | |
| `--primary-soft` | `#F4E9F0` | Selected chips, highlights |
| `--accent` | `#E8A33D` | Saffron: small highlights only (badges, today marker); never text on white |
| `--success` | `#1F7A4D` | Paid, completed |
| `--warning` | `#B26A00` | Dues, pending approval, waiting long |
| `--danger` | `#B42318` | Errors, cancel, variance, destructive |
| `--info` | `#2B5DA8` | Online booking badge, informational |

Each status colour has a `-soft` background (10–12% tint) for badges. Staff calendar colours: a
fixed set of 10 accessible pastels with dark text, chosen per staff member.

**Status mapping:** booked/confirmed = info · checked_in/in_service = primary · completed =
success · cancelled = muted (strikethrough) · no_show = danger · waiting (queue) = warning after
the estimated wait is exceeded.

Light mode only in the MVP.

## 3. Typography
- **Font:** Inter (Latin), with Noto Sans Devanagari as a fallback (Hindi-ready). Self-hosted via
  `next/font`.
- **Scale (px / line height):** 12/16 caption · 14/20 small · **16/24 body (default; never
  below 14 for content)** · 18/26 large · 20/28 h3 · 24/32 h2 · 30/38 h1 (dashboard only).
- Weights: 400 body, 500 labels and buttons, 600 headings and money totals.
- **Money and numbers:** `font-variant-numeric: tabular-nums`; totals 600 weight; ₹ via
  `<Money>` (en-IN grouping).

## 4. Spacing, layout, shape
- 4px base scale: 4, 8, 12, 16, 20, 24, 32, 40, 48.
- Page padding: 16 (mobile) / 24 (tablet) / 32 (desktop). Card padding 16.
- Radius: 8 inputs/buttons · 12 cards/sheets · full for chips and avatars.
- Shadow: one level only (`0 1px 2px rgb(0 0 0 / .06)`) for cards; sheets and dialogs use a
  stronger single shadow.
- Breakpoints: `sm 640` · `md 768` (tablet: two-pane POS) · `lg 1024` (sidebar) · `xl 1280`.
- Minimum supported width: **360px**.

## 5. Components (shadcn-based, in `components/ui` + `components/shared`)

| Component | Rules |
|-----------|-------|
| Button | Primary (plum, one per view), Secondary (outline), Ghost, Destructive. Height 44 (48 for POS primary). Loading = spinner + disabled, label kept. |
| Input / Select | Height 44, label above (always visible, no placeholder-only labels), helper/error text below. |
| `PhoneInput` | `+91` prefix fixed, numeric keypad (`inputmode="numeric"`), 10 digits, formats `98765 43210`. |
| `MoneyInput` | ₹ prefix, numeric keypad, paise handled internally, right-aligned. |
| `Money` | Formatting only; negative amounts shown with − and the danger colour where relevant. |
| Card | Surface, radius 12, border; header with title + optional action. |
| Badge | Soft background + strong text; used for statuses, never as buttons. |
| Chip (selectable) | Service/variant/stylist pickers in POS; selected = primary-soft + primary border. |
| Sheet (bottom on mobile, side on desktop) | Quick-add client, payment, approvals; never stack two. |
| Dialog | Only for confirmations of destructive/irreversible actions (cancel bill, anonymise). |
| Toast | Success/info, 4 s; errors stay until dismissed when the action failed. |
| Table | Desktop reports; on mobile, lists of cards. Sticky header, right-aligned numbers. |
| `EmptyState` | Icon, one sentence, primary next action. |
| `ErrorState` | What happened, a retry button, and a support hint; keeps user input. |
| Skeleton | Matches the final layout; no spinners for page loads. |
| Stat card | Label, big number, comparison chip (▲/▼ vs last week, coloured). |

## 6. Navigation
- **Mobile (< lg):** bottom nav with 4 items + a centre **New bill** button (raised, primary).
  - Owner: Home · Calendar · [New bill] · Clients · More
  - Receptionist: Queue · Calendar · [New bill] · Clients · More
  - Stylist: My day · Calendar · Clients · More (no New bill)
- **Desktop (≥ lg):** left sidebar (collapsible), the same items + Reports, Staff, Catalogue,
  Settings; New bill as a primary button at the top.
- Top bar: salon name, live connection dot (green/grey), pending approvals bell (owner),
  profile.

## 7. Key screen layouts
- **POS:** tablet+: catalogue left (search, category tabs, service chips), bill right (lines,
  totals, sticky Pay). Phone: a single column with a sticky bottom bar showing the total +
  **Pay**; the catalogue opens as a full-height sheet. Recent/popular services appear first.
- **Payment sheet:** large amount at the top, method buttons (Cash, UPI, Card) as big tiles,
  "Split" link, UPI QR inline, change due in large text.
- **Queue board:** columns Waiting / In service (by stylist) / Done today; token cards with the
  wait time; on a phone, tabs.
- **Calendar:** stylist columns, 15-min grid, now-line in accent, drag on desktop; on a phone,
  a stylist switcher + day list.
- **Dashboard (owner, phone):** stat cards in a 2-column grid → alerts (approvals, variance,
  dues) → today's timeline → 7-day chart.
- **Public booking:** single-column stepper, progress bar, sticky Continue button, salon
  branding at the top; no navigation chrome.

## 8. Forms
- Labels always visible; required fields marked; validation on blur and submit; errors next to
  the field + a summary at the top for long forms.
- Phone and money fields use numeric keyboards; dates use a native-feeling picker
  (DD/MM/YYYY).
- Destructive actions need a confirm dialog with the consequence spelled out ("This keeps
  INV/26-27/00042 but marks it cancelled").

## 9. States (required everywhere)
Loading (skeleton) · Empty (next action) · Error (retry, input kept) · Success (toast or
inline) · Offline/realtime-lost (top-bar dot + "Reconnecting…"; actions still work through
the server) · Permission-denied (explain, don't hide silently if the user navigated there).

## 10. Motion
150–200 ms ease-out for sheets, toasts and chip selection; no decorative animation; respect
`prefers-reduced-motion`.

## 11. Accessibility (WCAG 2.1 AA basics)
Contrast ≥ 4.5:1 for text · touch targets ≥ 44×44 · visible focus ring (2px primary, offset 2)
· keyboard-operable on desktop (POS: `/` focuses search, Enter adds, `P` pays) · semantic
headings and landmarks · form fields with labels and `aria-describedby` errors · status never
shown by colour alone (icon or text too) · `lang` attribute set.

## 12. Print and share
- **Thermal 58mm/80mm:** black only, 9–10pt, no shadows/backgrounds; logo in monochrome; layout:
  salon header → doc type + number + date → items (name, qty, amount) → discount → rate-wise tax
  summary → round-off → **total** → payments → dues (if any) → footer + "Thank you".
- **A4:** the same content in a full GST layout (supplier/recipient blocks, SAC/HSN column).
- Public bill page: the same as A4, responsive, with "Download PDF".

## 13. Tone of voice
Plain, polite, short. Indian English ("Bill", "Dues", "Walk-in"). Messages say what to do next.
WhatsApp templates are warm and brief, with the salon name first.
