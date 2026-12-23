# Audit fixes for gravitypants.com (homepage, pricing, signup)

Nothing has been changed yet. Constraints for every phase: same brand, type scale, colors and look; all routes, URLs, SEO metadata and working copy stay; no placeholder text; free-plan messaging stays; reduced-motion behavior stays.

## Step 1: where each finding lives and what causes it

| # | Finding | Where | Cause |
|---|---|---|---|
| 1a | Heavy videos on load | `src/components/site/ReelVideo.tsx`, `ReelCarousel.tsx`, `HomeReelVideo` in `src/routes/index.tsx`, `src/lib/site/reels.functions.ts` | Each example plays its full-size exported file at about 200px wide. `ReelVideo` starts downloading the whole file once it is within 200px of the screen, and the strip sits directly under the hero, so about seven start at once. The strip renders its list twice to loop, which doubles the video elements. Every video carries the `autoPlay` attribute even though play is already driven by code. Files come from private storage on one-hour links, so repeat visits cannot reuse them. |
| 1b | Stripe on the homepage | `src/lib/stripe.ts`, reached through `src/lib/stillframe/billing.ts`, imported by `src/components/SiteHeader.tsx` | The standard Stripe import adds its script the moment the module loads, and the shared header pulls it in on every public page. Read from the import chain; to be confirmed in the network panel first. |
| 1c | Tag Manager on the homepage | `src/lib/site/gtm.ts`, called from `src/routes/__root.tsx` | Added as soon as the page boots on every measured public page. |
| 1d | Oversized images, unused script | hero photos and quote avatar in `src/routes/index.tsx` (`photoSrc`), shared header | Staff-uploaded originals are shown at 300px and 238px with no smaller versions. The public header shares code with the signed-in app. Exact share to be measured before changing. |
| 2 | Step cards clip | `.home-step` in `src/styles.css` (line 1123) | Fixed `height: 500px` with `overflow: hidden`; the art takes 300px, so longer copy and the "Explore Google Ads" link are cut on two-column tablet widths. |
| 3 | Email popup | `NewsletterPopup`, `pastFirstPage` in `src/components/site/Newsletter.tsx` | Opens after two screen heights of scrolling or on exit-intent, on every size. The dialog focuses its first field, which is the email box. Wording is staff-saved content. |
| 4 | Examples strip | `ReelCarousel.tsx`, `.home-example-*` in `src/styles.css` | CSS loop that only pauses on hover or focus; no pause button. The track starts flush at the edge. Every link reads "Watch" at 28px tall. |
| 5 | Phone header | `SiteBar`, `MenuButton` in `src/components/SiteHeader.tsx` | 36px controls; label switches to "Begin" under 400px. |
| 6 | Accessibility | `text-site-primary` link in `index.tsx` (line 948); `<main>` in `SiteShell.tsx` and `AimanteShell.tsx` | `#0071e3` text on the `#f5f5f7` card; no skip link, `<main>` has no id. |
| 7 | Hero and trust | saved homepage content (`home_hero`, `home_quote`), stats array in `index.tsx` (line 983) | The saved hero note is "No editing experience needed." and overrides the built-in default, which already mentions the free first reel. The saved quote has an empty name and role. Stats are hard-coded. |
| 8 | Pricing | `src/routes/pricing.tsx`, `.pr-btn.sec` and `.pr-tier` in `src/styles.css` | All three plan buttons use the pale secondary style. Cards stretch to the tallest (Team). |
| 9 | Structure | `.home-how`, `.home-before`, `.home-features` min-heights (860, 880, 1620px); `.home-features-grid`; `SiteShell.tsx` footer; `AdvertisingConsent.tsx` | Fixed minimum heights leave blank gaps. Nine cards plus one full-width card produce uneven rows. "Made for" is one column of 16 links. The cookie button is always fixed bottom-left. |

## Step 2: phases

### Phase 1: Safe fixes (layout, accessibility, pricing buttons)
- Step cards: replace the fixed height with a minimum height and equal-height rows so copy and the link are never cut (finding 2).
- Text links on gray cards use the existing darker blue token to pass 4.5:1 (6).
- Add a "Skip to content" link and `id="main"` in both site shells (6).
- Phone header: 44px menu button and call to action; same "Make your first reel" label at all widths, tightening spacing rather than changing the words (5).
- Pricing: the highlighted plan gets the existing blue primary button; the other two get a clearly outlined button. Cards keep their own height instead of stretching to Team (8).
- Files: `src/styles.css`, `src/routes/index.tsx`, `src/components/SiteHeader.tsx`, `src/components/site/SiteShell.tsx`, `AimanteShell.tsx`, `src/routes/pricing.tsx`.
- Risks: header crowding at 320 to 360px; pricing cards of different heights may look less tidy than equal ones.
- Test: browser checks at 768, 800, 820, 1024px that no step card text is cut; 320, 360, 390px header sizes measured at 44px or more; contrast computed; keyboard Tab reaches the skip link first; pricing buttons still open sign-up and checkout.

### Phase 2: Performance
- Confirm first: record the homepage network load and name the five large files and the Stripe request, so fixes target the real ones.
- Examples strip plays small preview clips (about 480px wide, a few hundred KB) made once per reel; the full file loads only on the watch page or in the player. Only reels actually on screen load; the looped copies show the poster image until they scroll in.
- Drop the `autoPlay` attribute; playback stays code-driven, so reduced motion keeps working as today.
- Load Stripe only when a checkout opens.
- Load Tag Manager after the page has finished loading, with the same consent and host rules.
- Serve hero photos and the quote avatar at the size shown, in modern formats, with the first hero photo still prioritized.
- Measure the script bundle and split signed-in-only header code from the public header where it pays off.
- Files: `ReelVideo.tsx`, `ReelCarousel.tsx`, `src/routes/index.tsx`, `src/lib/site/reels.functions.ts`, `public-media.ts`, `src/lib/stripe.ts`, `src/lib/site/gtm.ts`, `SiteHeader.tsx`; a new stored preview link per reel.
- Risks: preview clips must be generated for existing reels and for each new one; delayed Tag Manager can miss visits that leave within a second or two; checkout opens slightly later the first time.
- Test: network recording before and after (target under 5 MB before scroll, no Stripe request on `/`); checkout still opens on `/pricing`; consent off still means no tags; reduced motion still shows stills; three Lighthouse runs compared.

### Phase 3: Popup and examples strip
- Popup: never opens while the visitor is still reading the top half. Proposed rule: on desktop, exit-intent or 60% scroll depth after 30 seconds; on phones, only near the end of the page. No automatic focus on the email box. Not shown on `/pricing` or `/signup`. Still once per browser, Escape still closes.
- Strip: visible Pause/Play button that works by keyboard and touch; stays still under reduced motion; first card starts fully visible with a normal left margin; links read "Watch <reel name>"; 44px tap height on phones. No "About [brand]" line is added.
- Files: `Newsletter.tsx`, `ReelCarousel.tsx`, `src/styles.css`, existing popup tests.
- Risks: fewer popup sign-ups; the Directory shares the strip and popup logic, so both sites are checked.
- Test: unit tests for the new popup rule (20%, 50%, 60% depth, time, phone); browser checks for pause by keyboard, focus not moved into the popup field, Directory strip unchanged.

### Phase 4: Homepage structure, trust and footer
- Remove the fixed minimum heights behind the 300 to 400px gaps.
- Features: an even grid with no orphan card; "A product link becomes three reel drafts" moves up into its own band right after "How it works", with its existing copy.
- Hero note: change the saved text to include the free first reel, no watermark, no card, no time limit (wording from `/pricing`).
- Stats: keep "4 formats from one edit" and "0 video skills needed"; replace the two vague ones with facts already stated on the site (for example the free first reel and MP4, GIF and HTML5 output).
- Footer: "Made for" in two columns on desktop, all 16 links kept for search; shorter on tablet.
- Cookie settings: once a choice is saved, the floating button becomes a link in the footer's bottom row; before that it stays as today.
- Files: `src/routes/index.tsx`, `src/styles.css`, `SiteShell.tsx`, `AdvertisingConsent.tsx`, saved homepage content.
- Risks: section order changes anchor positions (ids stay); the cookie link must stay reachable on every measured page, including ones without the footer.
- Test: page height and gaps measured at 1440 and 390px; all footer links still present once in the page; cookie settings opens from the footer and withdrawal still works across tabs.

After each phase: a summary of what changed, files touched and how to verify it.

## Needed from you
- Testimonial: the real name, role and company for the quote. Until then it stays as is; nothing will be invented.
- Popup rule: confirm the proposed timing or give your own.
- The "10 min" and "10+ templates" stats: confirm they can be replaced, or give figures you can stand behind.

## Technical details
- Stripe: switch `src/lib/stripe.ts` to the `@stripe/stripe-js/pure` entry so the script is injected by `loadStripe()` only.
- `ReelVideo`: observer margin reduced, `preload="none"` kept, sources attached only when intersecting; looped duplicates render `<img>` posters until visible.
- Preview clips: transcoded once (ffmpeg, H.264 and WebM, capped width and bitrate), stored as public CDN pointers or a public path alongside the private original, new nullable column on `site_reels` and the Directory reel source; fallback to the original when missing.
- Popup: `pastFirstPage` replaced by a tested pure function taking depth, elapsed time and pointer type; `onOpenAutoFocus` prevented on the dialog.
- Pricing: `.pr-tier.pop .pr-btn` uses `.pri`; new outlined variant from existing tokens; `.pr-grid { align-items: start }`.

## Optional ideas
- Persist the Pause choice for the strip across visits.
- Show the popup's offer inline in the footer form instead of repeating it.
