# Work log

## 10 December 2026: Phase 1

1. **Planning.** Read the product plan. Chose online Supabase over Docker because the laptop has 8 GB of memory.
2. **Project setup.** Next.js app, tests and git history. (`7a7a548`)
3. **Database.** All version 1 tables, privacy rules and the demo salon. (`7a7a548`)
4. **Screens.** Login, salon setup, services, staff, settings, home. (`fe36415`)
5. **Security fix.** Staff must accept an invite, and salons cannot find out who works elsewhere. (`739b2e6`)
6. **Plan change by the founder.** Email login replaced mobile OTP, WhatsApp was set aside and the AI assistant was dropped.
7. **Email login**, built in a second chat and then reviewed. (`9b99332`)
8. **Online database.** Created the tables, demo data and login settings in the Supabase project `salon-dev`. (`9b99332`)
9. **Handover documents.**

## Problems found and fixed

| Problem | Fix |
| --- | --- |
| Logging in could add a person to a salon that had entered their number, without asking | They must tap **Join** |
| An error message revealed that a number was used at another salon | Contact details only need to be unique within one salon |
| The staff edit page showed commission as 0, so saving again would have wiped it | Fixed in `app/(app)/staff/[id]/page.tsx` and covered by a browser test |
| Supabase's free plan refused the "6-digit code" email | Switched off in `supabase/config.jsonc` until an email service is connected |

## How the privacy tests were checked

One privacy rule was broken on purpose. The tests failed as they should, and the rule was put back.

## Phase 2, step 1: clients

Added the client list, search, add and edit screens for the owner and receptionist, with an optional email and message consent.
Online database updated with `20261210000005_clients.sql`. 58 rule tests and 12 browser tests pass.

## Phase 2, step 2: import clients

Added import from a CSV file, Google Contacts export or pasted list, with a preview and a reason for every row left out.
Online database updated with `20261210000006_import_clients.sql`. 70 rule tests and 14 browser tests pass.
