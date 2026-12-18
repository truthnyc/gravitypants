# Pricing page: three plans

## Where the page stands today

Checked in the code and the running preview after the last build:

- /pricing already shows three cards (Free, Starter, Team), the Monthly / Yearly toggle with "2 months free", the USD and taxes note, and a three-column comparison table. Business is not on the page.
- The card bullet lists are not the ones you wrote: they come from the shared plan file and read as flat lists ("1 seat", "10 exports a month", …).
- Team has no badge and no bold lead line.
- Add-ons are a sentence inside the fine print, not their own block. "Additional seats: contact us" is already gone; the fine print now says "Need more seats on Team? Extra seats $19/month or $190/year each."
- The structured data lists one monthly offer per plan, with no yearly prices.
- The same bullet lists are also shown on the in-app plan cards (Billing) and on /founding.

## What will change

### Plan cards

Free — $0, "No card needed", button "Make your first reel"
- 1 seat · 6 exports in total (first without a watermark, then 5 watermarked) · 1 GB storage
- MP4 and GIF, all 5 aspect ratios plus custom
- Google Fonts, logo, color and font brand settings, templates, duplicate, save as template
- 1 AI draft from a product link
- Your Aimanté page

Starter — $19/month or $190/year, "$1.90 per reel", button "Choose Starter"
- 1 seat · 10 exports a month · 10 GB storage · no watermark
- Everything in Free, plus:
- AI headlines and product-link drafts (up to 20 a month), creative brief
- 1 named brand kit with text style and voice
- Aimanté full page with unlimited reels, plus Aimanté insights

Team — $129/month or $1,290/year, "$0.86 per reel", badge "Best for brands running ads", button "Choose Team"
- First, in bold: "Publish to Shopify, Klaviyo and Meta Ads, and see your results in one place."
- 5 seats (you + 4 teammates), extra seats $19/month each · 150 shared exports a month · 50 GB storage
- Everything in Starter, plus:
- Shopify, Klaviyo and Meta Ads connections: send reels to product pages and email libraries, publish paused Meta ads and manage spend
- Unified Results and Meta ad reporting
- HTML5 export for display ads
- Unlimited named brand kits, shared brand kits and shared templates
- Priority support (reply within 6 hours)

"Everything in …, plus:" is shown as a small label between bullets, not as a ticked item. The Team card uses the page's existing highlighted-card style and badge style. The per-reel figure stays based on the monthly price in both toggle positions, as it does today.

### Add-ons block, below the plans

A titled "Add-ons" block with four items:
- Export packs: 5 for $25, 10 for $45, 20 for $80. Paid plans. Never expire.
- Extra storage: +10 GB for $5/month.
- Extra Team seats: $19/month each.
- Registered nonprofits: 10% off.

The fine print keeps only: prices in USD, taxes may apply, what counts as one export, and when counts reset. The "Give a reel, get a reel" line stays where it is.

### Comparison table

Three columns only, as now. Rows brought in line with the cards: storage, seats with the extra-seat price, product-link drafts (1 in total / 20 a month / Unlimited), named brand kits (— / 1 / Unlimited), Aimanté page and insights, HTML5 on Team only, priority support "within 6 hours".

### Search and sharing text

- Page description and share text: "Free, Starter from $19 a month and Team from $129 a month. Shopify, Klaviyo and Meta Ads publishing with Results on Team. No card needed to start."
- Structured data: one offer for Free ($0), and a monthly and a yearly offer for each of Starter ($19, $190) and Team ($129, $1,290). No Business offer.

### Questions section

Answers that mention plans are already updated. I will re-read each one against the new cards and correct any that disagree.

## One thing to decide by approving

The card wording lives in the shared plan file, so the same lists will also appear on the in-app plan cards in Billing and on /founding. That keeps every screen saying the same thing. If you want the new wording on /pricing only, say so and I will keep the others as they are.

## Not changing

Prices, limits, checkout, plan switching, the toggle, the hero, the referral line, the closing section, page layout and colours.

## Technical details

Files
- `src/lib/stillframe/plans-config.ts`: plan `features` become structured (`lead`, `summary`, `inherits`, `items`), all numbers still read from `PLAN_LIMITS`, `SEAT_ADDON`, `EXPORT_PACKS`, `STORAGE_ADDON`; add `badge` on Team, a `FREE_CARD` entry, an `ADDONS` list and `PRIORITY_REPLY_HOURS`; `checkoutProductCopy` flattens the structure; update `COMPARE` rows.
- `src/routes/pricing.tsx`: render lead line, badge, summary line, "plus" label, Add-ons block; trimmed fine print; JSON-LD offers per billing period.
- `src/components/billing/PlanCards.tsx`, `src/routes/founding.tsx`: read the new structure.
- `src/lib/site/page-metadata.ts`: /pricing description.
- `src/styles.css`: small rules for the lead line, "plus" label and Add-ons block, reusing existing `.pr-*` tokens; no new colours.
- `tests/billing/pricing-2026.test.ts`, `tests/billing/plan-map.test.ts`, `tests/team-channels.test.ts`: expected card copy, three-column table, no "Business" in anything /pricing renders, JSON-LD prices.

Checks
- Tests, then the page in the preview at 1440, 1280 and 390 wide in both toggle positions, and the structured data parsed from the page.

Known follow-on: the plan names and descriptions stored in Stripe's checkout still carry older wording; this change does not touch them.
