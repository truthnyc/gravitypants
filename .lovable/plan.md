# Pricing FAQ update

## Scope
Keep the pricing page’s current visual style and all 17 existing questions. Every answer will be available by opening its question, with all answers collapsed on arrival.

The current FAQ already contains an answer for every question, but only the first answer is expanded initially. Change that initial state and simplify the copy.

## Content changes
- Use your supplied answers verbatim for matching questions: trying Free, cancelling, reel ownership, discounts and Team connections.
- Keep “What if I need more than 10 exports on Starter?” and give it your “What if I run out of exports?” answer.
- Add your three questions that are not currently present: “What counts as an export?”, “What happened to the Business plan?” and “Can I add more people?”. Use the supplied answers verbatim. Business appears only in this explanatory FAQ, not as a plan for sale.
- Keep all other questions and use the short proposed answers below. The final reply will list these questions for your review.

## Proposed answers for questions not covered by your copy

**Do you charge extra to run Meta ads?**  
Meta Ads publishing is included in Team. Meta charges your ad budget directly; Gravity Pants adds no ad-spend fee.

**How do I send a reel to Shopify?**  
On Team, connect your store in Channels. Open a saved reel, choose Send to Shopify and select your products.

**Can I use my reels in Klaviyo email?**  
Yes. On Team, connect Klaviyo in Channels, export a GIF and send it to your Klaviyo image library. You choose when to use it in an email.

**Can a Meta ad go live by mistake?**  
Ads created here start paused. Only the workspace owner can choose Go live after reviewing the ad and its budget.

**Can I create a reel from a product link?**  
Yes. Paste a product link when starting a reel, then review the details and photos before generating it. Free includes one draft, Starter up to 20 a month and Team unlimited drafts.

**What is the difference between brand settings and brand kits?**  
Every plan saves your logo, colors and fonts. Starter adds one named brand kit with text style and voice. Team adds unlimited named kits that you can share with teammates.

**What if I run out of storage?**  
Free includes 1 GB, Starter 10 GB and Team 50 GB. Free up space in Account → Billing, or add 10 GB for $5 a month on a paid plan.

**How does the referral program work?**  
Share your referral link from Account → Billing. When a friend signs up and finishes their first export, you receive one export without a watermark. Keep the existing referral-guide link.

**What kind of photos work best?**  
Clear product photos with some space around the product work best. Phone photos are fine; try three to five photos for your first reel.

**Which formats can I export?**  
Every plan includes MP4 and GIF in all five aspect ratios, plus custom sizes. Team also includes HTML5 export for display ads.

**Can the AI write my headlines?**  
Yes, on Starter and Team. Use the headline or subline suggestions in the editor, then choose or edit the words you want. Free does not include AI headline suggestions.

## Implementation order
1. Update the shared FAQ content and add the three missing questions.
2. Set the pricing accordion’s initial selection to none. Keep click-to-open and click-to-close behavior, one answer open at a time.
3. Give each question an explicit connection to its answer for assistive technology, without changing the visual style.
4. Check every question in the running pricing page: all collapsed initially, each opens its own nonempty answer, closes again, and works by keyboard. Check desktop and phone layouts and the existing referral link.
5. Read the latest build result and run the relevant pricing tests. No billing, plan limits, stored data or payment changes.

## Technical details
- FAQ copy remains in `src/lib/stillframe/plans-config.ts`.
- Accordion state and accessible question/answer associations remain in `src/routes/pricing.tsx`.
- Reuse the existing pricing styles; no new UI library.
- Preserve existing pricing metadata and offers. This request changes explanatory copy, not prices or entitlements.

## Copy boundaries
The Business answer will reproduce your statement that customers have been emailed; this task will not send emails or verify past sends. The export-reset answer will use your wording without changing the existing monthly allowances for yearly subscribers.
