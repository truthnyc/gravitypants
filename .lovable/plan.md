# Activation and upgrade prompts

Three small growth features plus four tracked events. No prices, plans or Stripe products change.

## What exists today (checked)

- `/app` opens the Reels page. With no reels it shows only the "drop photos" box; the product-link form lives further in, on the new-reel Format step.
- Free already allows exactly one product-link draft, and Starter 20 a month. That allowance is counted in the database, so this request needs no new limit.
- Pack purchases are not kept as a history. Only the running total of extra exports and the last payment are stored, so "2nd pack in 60 days" and "$X spent" cannot be worked out yet.
- Plan access is decided in one database rule (`workspace_tier`) and mirrored in one app function (`planTier`). Staff-given free plans already override the paid plan there.
- Today there are 54 Free workspaces, 4 Team, 1 legacy Simple and no Starter subscribers, so nobody sees the nudge or trial on day one.

## 1. Free product-link draft

On the Reels page, when a Free workspace has no reels:

- Main action: a "Paste a product link" field with a "Make my reel" button. Dropping photos stays underneath as the second option.
- It runs the existing product-link flow (reads the product's photos, title and price, then opens the draft). The existing "check what we understood" and "pick one of three drafts" steps stay, and it still counts as one draft.
- Once the draft is used, that spot shows "Upgrade to Starter for 20 product-link drafts a month." with a "Choose Starter" button. The same line replaces the current wording in the product-link form on the Format step.
- Paid workspaces and workspaces that already have reels see the page as it is now.

## 2. Pack-to-Team nudge

- Start recording each pack purchase (which pack, price paid, date) when the payment is confirmed.
- When a Starter workspace has 2 or more pack purchases within 60 days, show a dismissible banner at the top of the signed-in pages:
  "You've spent $X on packs. Team gives you 150 exports a month plus publishing to Shopify, Klaviyo and Meta." with "Try Team free for 14 days".
- $X is the total of the packs bought in that 60-day window. The 150 comes from the plan file.
- Dismissing hides it for everyone in that workspace. It comes back only after another pack purchase.
- Never shown on Team, during a Team trial, or to staff-given plans. If the trial was already used, the button reads "Choose Team" and opens the normal plan switch.

## 3. Team trial

- Who: a workspace on Starter (monthly or yearly) that has exported at least 3 reels in total and has never had a Team trial. Only the owner can start it.
- Where to start: the nudge banner, the Team card on Billing, and the upgrade prompt shown when a Starter user opens a Team-only feature.
- What it does: for 14 days the workspace is treated as Team everywhere (5 seats, 150 shared exports, 50 GB, connections, Results, HTML5, shared kits, priority support). Their Starter subscription keeps billing as normal. Nothing is sent to Stripe.
- Ending: access is date-based, so on day 15 the workspace reads as Starter again with no job to run. Upgrading to Team during the trial uses the existing plan switch and ends the trial.
- Top bar: "Team trial · N days left" in the signed-in top bar, linking to the Team switch. On the last day it reads "ends today".
- One per workspace, enforced in the database, not the browser.

## 4. Tracked events

| Event | Fires when |
| --- | --- |
| `product_link_draft_created` | A product-link draft is successfully made (with the plan) |
| `pack_nudge_shown` | The banner is first shown for a qualifying purchase (with the amount) |
| `team_trial_started` | The trial starts (with where it was started) |
| `team_trial_converted` | A workspace that started a trial switches to Team (with days into the trial) |

No personal details are attached. These are recorded from the published site only, so they start counting after publishing.

## Assumptions to confirm

1. During the trial the workspace gets Team's full 150 exports. A Starter customer could export far more than 10 in those 14 days.
2. When the trial ends nothing is deleted. Teammates, connections, extra brand kits and files over 10 GB stay saved but locked, the same as when a Team subscription ends. I will confirm that behaviour first and tell you if it differs.
3. Extra seats and extra storage cannot be bought during the trial.
4. "Converted" counts a switch to Team at any time after the trial started, once per workspace.
5. Packs bought before this goes live are not counted, because no history of them was kept.
6. The days-left label goes in the main top bar, not the editor's top bar, which is already full on laptop screens.

## Technical details

Build order:

1. Verify first: read `export_status`, `workspace_is_team`, `workspace_seats`, `brand_kits_enabled`, `effective_billing` and storage limits to confirm each goes through `private.workspace_tier` (or list the ones that read `plan` directly and need the trial added). Check what a lapsed Team workspace keeps.
2. Migration:
   - `export_pack_purchases` (workspace_id, pack_id, exports, amount_cents, checkout_session unique, created_at); members read, only the payment handler writes.
   - `workspace_billing`: `team_trial_started_at`, `team_trial_ends_at`, `team_trial_converted_at`, `pack_nudge_dismissed_at`.
   - `private.workspace_tier`: after the staff/comp branches, return `team` when the tier is `starter` and `team_trial_ends_at > now()`.
   - Private definer functions with public invoker wrappers: `team_trial_status(_ws)` (eligible, reason, exports made, ends at, used), `start_team_trial(_ws)` (owner only, Starter, 3+ `export_usage` rows, never used; sets both dates), `dismiss_pack_nudge(_ws)`, `pack_nudge_status(_ws)`.
3. Plan file: `TEAM_TRIAL = { days: 14, minExports: 3 }`, `PACK_NUDGE = { purchases: 2, windowDays: 60 }`; `planTier` gets the same trial branch; pure helpers `teamTrialDaysLeft`, `packNudge(purchases, now)` in a new `src/lib/stillframe/growth.ts`.
4. Payment handler: insert a purchase row in the existing pack branch (same idempotency on the session id); set `team_trial_converted_at` when a workspace with a trial becomes Team.
5. UI: `ProductLinkStart` on the empty Reels page (reuses `FromLink`); `PackNudge` banner and the trial label in the app header; trial button on the Billing Team card and in `UpgradeDialog`; `changePlan` success fires the converted event.
6. Events: register the four `project.*` events in `.lovable/events.json`; `track` calls inside the success branch of each handler.
7. Tests: trial eligibility and one-time rule, tier during and after the trial, nudge threshold (1 pack, 2 in 60 days, 2 at 61 days), amount shown, dismissal and return.
8. Check in the preview with a test Starter workspace: empty Free dashboard, used state, banner, trial start, days left, forced end.
9. AGENTS.md rule and memory note for the trial and nudge rules.
