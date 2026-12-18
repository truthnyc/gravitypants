# Public pages: match the three plans (Free, Starter $19, Team $129)

Most of this wording was already updated when the three plans were built, so the search found far fewer matches than your list expects. Below is every match, then the exact changes still needed.

## Search results (app pages, help, emails, in-app text)

No matches at all: "$49", "$490", "5 exports", "5 GB", "20 GB", "on every paid plan".

### Wrong today, to be fixed
| Term | File and line | Current text |
|---|---|---|
| 7-day, 3 exports | src/routes/terms.tsx:14 | "New accounts start with a 7-day free trial with 3 exports" |
| Paid plans only | src/routes/features.tsx:173 | AI product-link drafts list ends "Paid plans only" |
| Simple, $35 | src/components/export/ExportPage.tsx:611 | "Remove the watermark — Simple, $35/month" (in-app, Export screen) |
| Simple, Business, paid plans only | src/lib/stillframe/billing-help.functions.ts:52 | Billing helper's background notes: "Starter, Simple, Business, Team … HTML5 on Business and Team" |

### Correct as they are, left alone
- "Business" meaning Meta's products (Facebook Login for Business, Meta Business Suite, Business integrations): src/routes/privacy.tsx:48, 52, 69; src/routes/meta-ads.tsx:163; src/lib/meta/errors.ts:26; src/routes/api/public/meta/callback.ts:4; src/lib/meta/AGENTS.md:2.
- "Business mailing address" (staff email form): src/routes/_authenticated/admin/marketing.tsx:149. "Services & Local Business" (a Directory category): src/lib/directory/directory.ts:42.
- "What happened to the Business plan?" FAQ you wrote: src/lib/stillframe/plans-config.ts:381.
- Labels so existing Business and Simple subscribers and staff still see the right plan name: src/lib/stillframe/plans-config.ts:43, 93, 194, 207, 268; src/lib/stillframe/billing.functions.ts:41; src/lib/stillframe/template-doc.ts:47, 48; src/routes/_authenticated/app/templates.index.tsx:157; src/routes/_authenticated/admin/clients.tsx:72; src/components/admin/AdminShell.tsx:96; src/components/directory/ShareStep.tsx:38.
- "Simple" as an ordinary word: src/routes/blog.index.tsx:20 ("Simple advice…"), src/routes/index.tsx:522 ("Simple motion controls").
- "paid plans only" in code notes about packs, storage and AI headlines (all still true): src/lib/stillframe/plans-config.ts:64, 76; src/lib/stillframe/billing.functions.ts:134; src/lib/stillframe/plan.ts:56.

## Changes

### /features (src/routes/features.tsx)
- Line 95: → "Named brand kits: 1 on Starter, unlimited and shareable on Team" (keeping the list of what a kit holds).
- Lines 41 and 173: → "1 draft on Free, up to 20 a month on Starter, unlimited on Team".
- Lines 166 and 183 ("Faster replies on paid plans", "Priority on paid plans"): → "Email support on Starter; priority support on Team".
- Line 163: "Team plan: 5 seats with shared templates and brand kits" + "; extra seats $19/month each".
- HTML5 lines (137, 180) already say "HTML5 on Team"; no change.

### /how-it-works (src/routes/how-it-works.tsx)
- Line 14 (Create): add "Paste a product link to start a draft — once on Free, up to 20 a month on Starter, unlimited on Team."
- Line 17 (Brand kit): → "On Starter, save a named brand kit with its own text style and voice; on Team, save as many as you need and share them."
- Line 20 already says "HTML5 on Team"; no change.

### /html5-ads (src/lib/site/search-pages.ts, src/lib/site/page-metadata.ts)
- Description already reads "Team plan only; not for Google Ads yet." and "HTML5 on Team."
- Line 418: "The Free and Starter plans export MP4 and GIF." → "Free and Starter export MP4 and GIF."

### /help (src/routes/help.tsx, src/lib/stillframe/guide.ts)
The Business advice, the old storage line and the "more than 5 exports" article are no longer on the page, so I will add the new versions rather than edit old ones:
- New question "What if I need more than 10 exports on Starter?" with your answer: "Making more than 10 reels a month? Add an export pack, or move to Team for 150 shared exports plus publishing to Shopify, Klaviyo and Meta."
- New storage answer: "Free includes 1 GB, Starter 10 GB and Team 50 GB."
- guide.ts:80: add "Starter has 1 named brand kit; Team has unlimited."
- Free plan answer already says one AI product-link draft with AI headlines on paid plans; no change.
- "How do I work with my team?" already ends with the extra seats line; I will make it read "extra seats are $19/month each".
- HTML5 mentions already say Team.

### /terms (src/routes/terms.tsx)
- Line 14 only: → "Every account starts on the Free plan, with no time limit and 6 exports (the first without a watermark)."
- Not touched, for your review: line 20 still says "including reels made during the free trial".

### Homepage (src/lib/site/homepage.ts:72)
- "New · MP4, GIF and HTML5 in one export · HTML5 on Team" → "New · MP4, GIF and HTML5 (on Team) in one export".

### In-app text found by the search (not public pages; say if you would rather leave them)
- Export screen link → "Remove the watermark — Starter, $19/month", reading name and price from the plan file.
- Billing helper notes → Free, Starter, Team; HTML5 on Team; existing Business subscribers keep their plan.

### Checked, nothing to fix
- "Made for" pages (product video, image to video, Instagram Reels, TikTok, Shopify, Etsy, GIF for email, small business, the five category pages): only "first one free" claims, and the small-business price already reads from the plan file ($19 for 10).
- Sitemap: no plan names, prices or limits.
- Blog: one mention, "The Free plan needs no card and has no time limit…", which is correct.
- Welcome and sign-up emails, About, Referrals, Sign up: already match.

## Checks and report
- Open /features, /how-it-works, /html5-ads, /help, /terms and the homepage in the preview at desktop and phone widths and confirm each new line shows.
- Re-run the same search and the pricing tests.
- Reply with a list of every page and line changed.

## Technical details
- Numbers come from `PLAN_LIMITS`, `SEAT_ADDON` and `SALE_PLANS` in `plans-config.ts` wherever the sentence allows, so they cannot drift again; your exact wording is kept.
- No database, payment or permission changes. The saved homepage setting `home_exported` ("MP4, GIF + HTML5") has no plan claim and stays.
