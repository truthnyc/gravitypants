# Three plans: Free, Starter, Team (Business retired)

## What changes for customers

| | Free | Starter | Team | Business (existing only) |
|---|---|---|---|---|
| Price | $0 | $19/mo · $190/yr | $129/mo · $1,290/yr | $49/mo · $490/yr |
| Seats | 1 | 1 | 5 + extra at $19/mo or $190/yr | 1 |
| Exports | 6 lifetime (first clean, 2–6 watermarked) | 10 per period | 150 shared per period | 30 |
| Storage | 1 GB | 10 GB | 50 GB | 20 GB |
| Product-link drafts | 1 lifetime | 20 per period | Unlimited | As today |
| AI headlines + creative brief | Off | On | On | On |
| Named brand kits | 0 | 1 (text style and voice) | Unlimited, shared | As today |
| HTML5 | Off | Off | On | On |
| Aimanté insights | Off | On | On | On |
| Shopify / Klaviyo / Meta + Results | Off | Off | On | Off |
| Shared templates, priority support | Off | Off | On | Off |

Business disappears from pricing, sign-up, upgrade dialogs, plan pickers and Billing. Anyone already on it keeps it and sees it only as "your current plan".

## What I found in the project today

- Prices are already identified by stable names (`starter_monthly`, `team_yearly`, …) that are the same in test and live, and the app looks them up by that name.
- The payment handler has the fault you describe: a price it does not recognise sets the plan to "none", which removes access.
- No workspace is on Business in test or live. One test workspace is on the retired Simple plan.
- Plan changes go through Manage Billing, and the app builds that page's rules itself (it currently offers every plan, Business included).
- Starter is 5 exports and 5 GB today; named brand kits exclude Starter; product-link drafts are refused on Free and uncounted on paid plans.
- Export limits live in the database `plans` table and Free's rules are written into the export check, separate from the plan file.

## Changes to your Stripe Dashboard checklist

- Team seat product: do not create it by hand. I create it in test with the two prices, and it copies to live when you publish. A hand-made one would not be recognised.
- Price IDs in environment variables: not needed. The stable price names already separate test from live, so there is nothing to paste and nothing to get wrong per environment. The plan file maps each price name to its plan.
- Customer Portal settings: the Dashboard settings are not the ones customers see. The app's own portal rules will be rebuilt to allow only Starter and Team.
- Coupons: the app creates FOUNDING and BUSINESS_TO_TEAM itself in each environment if missing, with those exact IDs. If you already made them with those IDs, they are reused.
- Archiving Business prices: fine to do; existing subscribers keep renewing.

## Assumptions (tell me if any is wrong)

1. "Per billing period" means per month for yearly subscribers too, as exports work today. Yearly Starter gets 10 a month, not 10 a year.
2. Simple stays as it is: retired, hidden, existing subscriber keeps it.
3. Export packs, the +10 GB storage add-on, referrals and the nonprofit discount stay unchanged for paid plans.
4. Existing Starter subscribers get the new limits (10 exports, 10 GB) immediately.
5. Team → Starter is refused while the workspace still has teammates or extra seats; the message says to remove them first.
6. FOUNDING's 250-use cap and "Starter yearly only" are enforced by the coupon and by the founding link only ever opening Starter yearly.
7. A Business subscriber who switches to Team monthly inside the app gets BUSINESS_TO_TEAM automatically.

## Build order

1. **One plan file.** Rewrite `plans-config.ts` around `free`, `starter`, `team`, `business_legacy` (plus retired Simple): seats, exports, clean/watermark rule, storage, product-link drafts, AI on/off, kit count, HTML5, insights, integrations, priority support, prices, price names, seat add-on, coupons. Storage limits, plan names and the price→plan map are derived from it rather than kept beside it.
2. **Database.** Update Starter to 10 exports; add limit columns to `plans` filled from the plan file; add `extra_seats` to workspace billing; add a product-link draft counter with an atomic claim (lifetime on Free, per period on Starter, uncounted on Team); count extra seats in the seat check; allow one named kit on Starter and none on Free; make the export check read Free's rule from `plans`. Stored plan values for Business stay as they are so nothing existing breaks.
3. **Stripe catalogue (test).** Create "Team seat" with `team_seat_monthly` $19 and `team_seat_yearly` $190.
4. **Payment handler.** Pick the plan item by price name only; an unknown price logs an error and leaves plan and status untouched; mirror seat quantity into `extra_seats`; never read the seat or storage item as the plan.
5. **Seats.** Owners and admins on Team add or remove extra seats in Billing. The seat price always matches the Team interval; removing is refused below the number of people already on the team. Charged pro rata.
6. **Starter ⇄ Team in the app.** A "Switch plan" action changes the existing subscription with a prorated charge or credit, keeps the storage add-on, moves or drops seats, and shows the amount before confirming. Manage Billing is rebuilt to offer only Starter and Team.
7. **Founding member link.** `/founding` (sign-in if needed) opens Starter yearly checkout with FOUNDING applied; shows "no longer available" once the 250 are used. First step: confirm in test that a coupon is accepted alongside the tax handling the checkout uses; if not, I report back before going further.
8. **Hide Business** in pricing, sign-up, upgrade dialog, plan cards, Billing, FAQ, compare table, staff plan pickers for new grants.
9. **Every place that prints a plan name, price or limit reads the plan file**: upgrade dialogs, limit-reached messages, Billing, export counter, storage meter, tooltips, help guide, pricing and marketing pages, FAQ, and the plan emails.
10. **Tests and checks.** One test per rule (limits per plan, unknown price keeps access, seat interval match, seat floor, proration switch, founding only on Starter yearly, Business hidden but honoured, plan file equals database rows). Extend `check:billing`.
11. **Test-mode walkthrough**, which I run first and then hand you as steps with card 4242 4242 4242 4242: new Starter; new Team; Starter → Team with the prorated charge; add a seat and invite a sixth person; `/founding` showing $150 for the first year; a Business workspace keeping 30 exports, HTML5 and insights with Business absent from every picker. Then publish and repeat the first purchase live.

## Technical details

Files changed
- `src/lib/stillframe/plans-config.ts`, `plan-map.ts`, `storage-limits.ts`, `plan.ts`, `billing.ts`, `channel-access.ts`, `signup-choice.ts`
- `src/lib/stillframe/billing.functions.ts` (checkout coupon, `changePlan`, `setExtraSeats`, founding checkout), `portal.server.ts` (tag v3, Starter + Team only), `storage.functions.ts`, `billing-help.functions.ts`
- `src/routes/api/public/payments/webhook.ts`
- `src/lib/stillframe/url-reel.functions.ts`, `url-reel.server.ts` (draft allowance), `copy-suggest.functions.ts`, `draft-reel.functions.ts` (read gates from config)
- `src/lib/stillframe/team.functions.ts`, `team-invite.ts`, `admin.functions.ts`, `client-bulk.ts`
- `src/components/billing/PlanCards.tsx`, `UpgradeDialog.tsx`, `CheckoutDialog.tsx`, `BillingHelp.tsx`; new `SeatControl.tsx`, `SwitchPlan.tsx`
- `src/components/brand/BrandKits.tsx`, `src/components/app-ui/tips.ts`, `src/components/admin/ClientBulkActions.tsx`
- `src/routes/_authenticated/app/account_.billing.tsx`, `stats.tsx`, `templates.index.tsx`, `account_.directory.tsx`, `admin/clients.tsx`, `admin/clients_.$id.tsx`
- `src/routes/pricing.tsx`, `signup.tsx`, `index.tsx`, `features.tsx`, `how-it-works.tsx`, `about.tsx`, `contact.tsx`, `referrals.tsx`, `meta-ads.tsx`, `video-ads-for-small-business.tsx`, `aimante.join.tsx`; new `founding.tsx`
- `src/lib/site/search-pages.ts`, `page-metadata.ts`, `blog.ts`, `homepage.ts`, `src/lib/stillframe/guide.ts`, `src/lib/channels/labels.ts`, `src/lib/directory/brand-stats.ts`
- `src/lib/email-templates/plan-started.tsx`, `welcome.tsx`, `trial-signup.tsx`, `client-invite-copy.tsx`
- `scripts/billing-check.ts`, `tests/billing/*` (new and updated), `src/lib/stillframe/AGENTS.md`
- Two database migrations (limits + seats; product-link draft counter)

Left alone: `src/lib/shopify/app-pricing.ts` (the Shopify app's own pricing), privacy page, Meta/Google code that only mentions "business" as an account type.

Notes
- Proration uses the same rule as the portal today (`always_invoice`), so app and portal agree.
- Coupons attach to the Starter and Team products; price-level limits (yearly only, monthly only) are enforced in server code, because Stripe coupons restrict by product, not by price.
- Managed tax handling stays on for new checkouts; coupons and extra line items are not among its listed conflicts, verified in step 7 before relying on it.
- SQL limits remain the enforcement point; a test fails whenever the plan file and the `plans` rows differ.

## Optional ideas

- Email existing Starter subscribers about the doubled allowance.
- Show founding places left on `/founding`.
