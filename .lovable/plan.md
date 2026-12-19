# Moving existing subscribers to the new plans

## What exists today (checked just now)

- Subscribers in the database: 4 on Team, 1 on the old Simple plan (a test-mode account), 54 on Free. There are no Starter subscribers and no Business subscribers, in test or live.
- Starter's new limits (10 exports, 10 GB, 1 named brand kit, insights) are already in force for every Starter subscription since the three-plan change. They were not held back until renewal.
- Business is stored as `business` / `business_yearly` (30 exports, 20 GB) and still works for anyone on it. It is not for sale.
- Switching from Business to Team monthly already applies BUSINESS_TO_TEAM ($80 off for 6 months) in the plan-switch dialog, which shows the charge before the customer confirms.
- Customer emails (plan started, payment failed and others) already go out through the app's email system.
- No Business offer email, banner, deadline or admin list exists yet.

## What this means

- Starter: nothing to move. With no Starter subscribers, nobody was affected by the limits changing early. No work proposed.
- Team: no change.
- Business: nobody would receive the email or see the banner today. The flow below is still worth having if a Business customer exists in live Stripe that the app has not recorded, or for staff-given Business plans. If you would rather skip it, reject the plan and I will only add the admin list.

## Business offer

Two options, shown in the email and in a banner:

- (a) Move to Team: $49/month for 6 months, then $129/month.
- (b) Move to Starter: $19/month, starting now.

Rules:

- Nothing changes unless the customer presses a button and confirms the charge shown. No automatic move, ever, to any price.
- Both buttons open the existing plan-switch confirmation. Time left on the Business plan is credited.
- The 30 days start when the offer email is sent to that customer.
- After 30 days with no choice: they stay on Business exactly as now, and the admin list marks them "No choice after 30 days". The banner stays until they choose or dismiss it.
- The stored plan value stays `business`; screens label it "Business (legacy)". Renaming the stored value would risk breaking billing for no visible gain.
- Only owners and admins of the workspace see the banner.

## Draft email (for your approval; nothing is sent by building this)

Subject: Your Business plan is changing. Choose what happens next

> Hi {name},
>
> We've simplified Gravity Pants to three plans: Free, Starter and Team. The Business plan is no longer offered, and you're one of the customers still on it.
>
> Nothing changes unless you choose. Your Business plan keeps working at its current price. You have two options:
>
> **Move to Team for $49 a month for 6 months**, then $129 a month. Team adds 5 seats, 150 shared exports a month, 50 GB, publishing to Shopify, Klaviyo and Meta Ads, Results reporting and HTML5 export.
> [Move to Team]
>
> **Move to Starter for $19 a month.** Starter has 1 seat, 10 exports a month, 10 GB, one named brand kit and Aimanté insights. That is fewer exports and less storage than you have now.
> [Move to Starter]
>
> You'll see the exact amount before you confirm, and any time left on your Business plan is credited. Please choose by {deadline}. If you do nothing, you stay on Business and we'll get in touch.
>
> Questions? Reply to this email.
>
> Gravity Pants

## Draft banner (signed-in pages, Business workspaces only)

> **The Business plan has been retired.** Move to Team for $49/month for 6 months (then $129), or to Starter at $19/month. You stay on Business until you choose.
> [Move to Team]  [Move to Starter]  [Dismiss]

On Billing, the same two options appear as a card with the deadline date.

## Admin view

New page "Business (legacy)" in the staff area listing every workspace on Business, plus those that moved through the offer:

| Column | Shows |
| --- | --- |
| Workspace and owner email | Links to the client page |
| Plan | Business monthly or yearly |
| Renews on | Next renewal date |
| Offer sent | Date, or "Not sent" with a Send offer button |
| Days left | Countdown, then a "No choice after 30 days" flag |
| Choice | Team, Starter, or none yet, with the date |

"Send offer" sends the approved email to one customer at a time, asks for confirmation first, cannot send twice, and is recorded in the staff audit log.

## Assumptions to confirm

1. Yearly Business customers ($490) get the same two monthly options; their unused time becomes credit.
2. The $49 Team offer stays available after the 30 days. The deadline only drives the admin flag.
3. The old Simple plan is left alone.
4. I will change the pricing FAQ line "we've emailed them their options" to "we're emailing them their options" until an offer has actually been sent.

## Optional ideas

- A reminder email one week before the deadline.
- A count of undecided Business customers on the staff home page.

## Technical details

1. Migration: `workspace_billing` gains `business_offer_sent_at`, `business_offer_choice` (`team` | `starter`), `business_offer_chosen_at`, `business_banner_dismissed_at`; a member-callable `dismiss_business_banner(_ws)` wrapper over a private definer function, same pattern as `dismiss_pack_nudge`.
2. Plan file: `BUSINESS_OFFER = { days: 30, teamPriceId: "team_monthly", starterPriceId: "starter_monthly" }`; offer prices derived from `COUPONS.businessToTeam` and `SALE_PLANS`. Pure helpers in `business-offer.ts` (deadline, days left, flag, banner visibility). `PLAN_NAMES` label "Business (legacy)".
3. Recording the choice: in `changePlan` after a successful switch from the Business tier, and in the payment webhook when a workspace with an offer moves from Business to Team or Starter (covers switches made in Manage Billing).
4. Email template `business-plan-options.tsx` registered in the template registry; sent only by staff server function `adminSendBusinessOffer` (staff check, atomic claim on `business_offer_sent_at`, audit row, idempotency key per workspace).
5. Banner `BusinessOfferBanner` under the signed-in top bar beside the pack nudge; buttons open `SwitchPlanDialog`; Billing card.
6. Admin: `adminListBusinessLegacy` in `admin.functions.ts`, route `_authenticated/admin/business-legacy.tsx`, nav entry.
7. Tests: deadline and flag at day 29/30/31, banner hidden for other plans and after a choice, coupon only on Team monthly from Business, no code path that changes a plan without `changePlan`.
8. Check in the preview with stand-in Business data (no real Business customer exists), plus a test-mode Stripe preview of Business to Team showing $49.
