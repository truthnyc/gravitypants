# Existing invitation sharing consent
- [x] Reuse a pending/approved application linked to the exact invitation and website; record consent once without changing the application, sending duplicate emails or publishing. Invalid/unlinked/declined cases remain blocked; test mode never records consent.
- [x] 214 Directory tests pass (3 existing skips); build OK. Real Marky’s preview submissions succeeded at 1280/390px. Live Aimanté invitation renders in read-only test mode. Live records still have one linked application, no consent and no Directory reel.
- [ ] Publish the app before asking Marky’s to retry its live invitation. A real brand consent submission and subsequent staff publication were deliberately not performed on the brand’s behalf.

# Invitation reel editing (preview only)
- [x] Show the exact sent attachment and filename in Edit reel with a staff-only 10-minute media link and reload handling; distinguish it from saved source projects. Both actual Marky’s/Convive GIFs decode at 1280/390px with no clipping, errors, or focus regression. All 57 targeted tests and latest build pass; no real source links, reels, approvals, previews or emails changed. Preview only.
- [x] Add staff-only Edit reel with a persistent, explicitly chosen source and the existing audited editor; keep approvals and publication unchanged.
- [x] Allow explicitly confirmed replacement of an unapproved invitation with a new export, preserving old files and refusing stale or approved replacements.
- [x] 55 targeted tests pass, including staff denial, original selection, existing edit sessions, approved/stale preview guards and upload failures. Real Marky’s/Convive dialogs, original search, selected controls, Cancel/Escape/focus return and 390px layout pass; no customer reel, link, preview, approval or email changed. Real editing/export/replacement transactions were not performed; no publication.

# Staff Directory replacement (preview only)
- [x] Add Replace with latest export to live reels in All Directory reels and expanded brand pages, including editorial brands. Staff-only review compares the live video and the original project's latest MP4; explicit approval copies to a unique path, clears old clips, preserves listing metadata and old files, and refuses stale reviews or existing pending updates.
- [x] Real Stellar EQ review and latest-export playback checked at 1280/390px; Cancel, Escape and focus return pass without replacing customer media. Targeted replacement, copy and media tests pass; live guard exemptions confirmed. No app publication or actual customer replacement performed.

# Private blog visuals (preview only)
- [x] Add structured figures with captions, alternative text, section placement and ordering; staff-only private screenshot upload and public-example selection; draft/public rendering shares the same presentation and explicit snapshot publication.
- [x] All six drafts illustrated with 18 captioned figures: six supplied Shopify captures, one supplied Klaviyo Images capture, real tutorial screenshots and two existing published reel posters. Article text preserved; all six remain unpublished.
- [x] Real staff upload/save/reload and all six previews checked at 1280/390px with no horizontal overflow or console errors; sample images decoded. Ordering, removal and unsaved-change protection checked without saving temporary changes. Visitor cannot open the unpublished Shopify article or staff area; private bucket and staff-only read policy confirmed. All 29 blog tests pass; latest build OK and typecheck passes. No app publication or customer/service transaction performed.
- [x] Supplied screenshots cropped to remove plan/usage and merchant metadata, stored privately through the draft uploader. Shopify product-media capture is labeled as the product editor, not proof of storefront playback. Earlier tutorial captures and published posters are explicitly labeled, not claimed as newly generated walkthrough results. Exact product-link review/three-draft and storefront playback captures remain editorial refinements, not invented substitutes; current drafts have real supporting visuals.

# Published reel replacement and sharp thumbnails (preview only)
- [x] Confirm live Stellar EQ MP4 is the 16:44 export pinned at 16:47; newer export is 16:55, no pending update. Share saves metadata/poster, not reviewed live video.
- [x] Sharpen future posters to native resolution; use unique media addresses, preserve prior approved files and clear older preview clips on approval; clarify Share replacement instructions.
- [x] 199 Directory/public-media/studio/admin tests pass (3 existing skips); current build OK. Stellar EQ cards at 1280/390px use static posters without loading video or overflowing; existing poster measures 576×720. Reviewed Share, Account update submission, Admin review, lazy pinning/backfill, popup/grid/Stage, Showcase/Examples/watch readers, permanent media endpoint and storage/approval guards. Full-resolution generation and actual replacement are covered by tests, not a real customer publish. Existing live video/poster remain unchanged; replacement still requires Submit latest export and staff approval. Preview changes are not published.

# Font-only brand kit text style (preview only)
- [x] Count saved headline/subline fonts as a defined text style in Edit and shared compliance/reset helpers; preserve optional settings, logo behavior, words and other frames.
- [x] Apply the same saved-font rule when first adding words to photo-only reels, without altering template layouts; export warning/fix uses the shared compliance helpers.
- [x] 39 kit/creation/export tests and current build pass. Browser confirms font-only Brand style recognition using an isolated kit response in the affected read-only editor; no customer data saved. Reset behavior exercised by tests, not a real writable customer session. Reviewed kit selection/open-time repair, first-word styling, template creation, preview/rendering, Shopify text settings and export check/fix; optional style application remains separate from fonts already applied by identity selection.

# Breadcrumb navigation (preview only)
- [x] Add public and admin navigation trails, excluding home pages and application/embedded screens; use loaded public titles and readable staff labels.
- [x] Browser checked Pricing, Features, Examples, Blog, a public article, Admin Blog drafts and the current draft at 1280/390px: readable labels, one current-page marker, no overflow, keyboard parent navigation and both home exclusions. Aimanté About → Home works; no console errors or article changes. All 19 breadcrumb/blog tests pass; build OK. No app publication. Other staff pages share the layout but were not individually exercised; true phone hardware and screen readers not checked.

# Blog draft review
- [x] Store six staff-only drafts separately from public article snapshots.
- [x] Add staff list, editor, private preview, saving and confirmed publish/unpublish/delete.
- [x] Browser checked all six real drafts at 1280/390px, private preview, unsaved-change protection, and a temporary article through create/save/reload/publish/private revision/unpublish/delete; no console errors. Existing article preserved; draft public URLs return not found. Six real drafts remain unpublished; anonymous draft access denied. 13 targeted tests pass; full suite: 1,187 passed, 3 skipped (then all 3 newly added public-isolation tests passed separately); latest build OK. No app publication.

# Shopify client templates and thumbnails (preview only)
- [x] Add store-private assignments, shared catalog filtering and temporary thumbnail links.
- [x] Verified store isolation and website/artwork RLS in isolated tests; 146 Shopify tests pass and build OK. Real admin store chooser and thumbnail checked at 1280/390px; Shopify thumbnail display and keyboard selection checked with isolated API responses and real saved artwork. No real assignments or template releases made; actual merchant-admin embedding is not exercised.

# Channels workspace and badge placement (preview only)
- [x] Show the current workspace from the switcher's existing source in the page, Manage panels and Connect dialogs; align desktop badges next to buttons without changing phone rows or channel behavior.
- [x] Browser checked 360/390/768/1024/1280/1440px with disconnected, connected and two-button attention states, long workspace/account names, equal desktop rows, 12px badge/action gaps, keyboard opening/Escape/focus return, loading space and a single-workspace fixture. Real workspace switch updates the label to match the switcher. 30 channel tests pass; full suite rerun: 1,135 pass, 3 skipped; build OK. Initial suite run had one intermittent unrelated newsletter token-tampering failure; no newsletter files changed.
- [ ] Not exercised: real Connect/Reconnect/Save/Disconnect transactions, true phone hardware or screen reader. Layout fixtures use isolated status responses; no connection data changed.

# Channels page as a grouped list (preview only)
- [x] Store / Email / Ads groups with one row per channel, per-row loading and error states, "X of 4 connected", sign-in renewal notice, and right-side Manage panels holding every existing setting with Reconnect/Disconnect at the bottom. Checked at 360/390/768/1280/1440px with sample data (nothing connected, all connected, needs attention, one failing, one slow, long names, member without permission) and by keyboard; 1,132 tests and the build pass. No server, database, billing or sign-in changes.
- [ ] Not exercised with real accounts: real Save, Disconnect and sign-in round trips (the checks used sample statuses and cancelled every confirmation).

# Remove Campaign Monitor brand channel (preview only)
- [x] Remove from Channels, connection count, reel sending and pricing comparison; retain stored connections, draft history and staff marketing.
- [x] Full suite: 1,132 passed, 3 skipped; build OK. Real-status Channels checked at 390/1280px: four-channel count, fixed groups, no overflow; Pricing no longer lists Campaign Monitor. No data, credentials or staff marketing changes.

# Approved public Shopify app (preview only)
- [x] Website connect defaults to the approved public app; saved custom tokens and refresh tested. Shared secondary listing links on Home/Features/Pricing checked at 390/1440px with no overflow. All 195 Shopify/pricing tests and production build pass; refreshed a stale pricing-copy assertion without changing prices. Preview only; no publishing, secrets, billing-rule or data changes.

# Pricing comparison clarity
- [x] Phone exclusions now say “Not included”; Team card includes unlimited product-link drafts and both seat rates; export labels distinguish lifetime/monthly. Verified at 360/390/768/1280/1440px with no overflow or browser errors; 32 pricing/access tests and build pass. Preview only; Stripe product descriptions remain separate and unchanged.

# Final QA pass, Phases 1-7 (2026-12-24)
- [x] Re-tested every phase criterion in the browser; 1,101 saved tests pass; 83 footer, header and sitemap pages resolve. Live site (already carrying Phases 1-7): 1.29 MB at load, 151 KB media, 1 of 15 videos with a source, Lighthouse desktop 92/96/95, LCP 1.2-1.3 s.
- [x] Fixed in preview, needs publishing: Examples "Example of the week" caption and button cut off at 390/768/820px; Google Analytics script (182 KB) now waits for the first interaction like Tag Manager.
- [ ] Open: testimonial stays hidden until a real name, role and company are supplied. Not done: further script splitting, CSS trimming, AVIF, automatic small clips and stills for new reels.

# Phase 7 content structure and cleanup
- [x] Tighten homepage spacing and four steps; promote product-link drafts and keep six balanced features.
- [x] Preserve moved feature details on /features and reorganize every footer URL.
- [x] Verify at 360/390/768/820/1024/1280/1440/2300px: homepage shorter by 2,294px desktop and 1,538px phone; desktop footer 488px; six balanced features, every footer destination preserved, moved details and four named landing pages work. Cookie footer placement, Escape/focus and reload pass at 390/1440 with isolated host simulation; consent unchanged. 21 regression tests and build pass; preview only.

# Audit fixes (homepage, pricing, signup)
- [x] Phase 5: first-focus Skip to main content, 44px mobile header/footer targets, scroll-aware public mobile header (390/360px, CLS 0), and full CTA preserved. Reported blue-on-gray 4.31:1 -> accessible 5.44:1 (flagged link already fixed in preview); 208 links/eyebrows across Home/Features/How it works pass. Menu/newsletter/video/brand/cookie dialog keyboard and Escape checks pass; cookie dialog uses an isolated local host proxy without changing consent. Reduced-motion video and Phase 4 strip regressions pass. Preview only; not a full signed-in-app accessibility audit.
- [x] Phase 4 examples-strip follow-up: stationary scroll-snap list, unique whole-card reel links, 44px arrows and native touch swipe; full first/last cards and readable captions checked at 1440/820/768/390px. Reduced-motion, zero off-screen sources, visible-only hover loading, and media-to-watch-page navigation pass. Phase 3 popup/footer regression checks pass; preview only.
- [x] Phase 3 retune: no modal below 1024px or on coarse pointers; desktop exit-intent or 65% depth after 30 seconds; shared signup state prevents duplicate submissions; Escape restores prior focus. Browser checks pass at 1440px, 390px, 820px and 1280px coarse-pointer, with persistence and isolated footer signup; 39 newsletter tests pass. Real email delivery unchanged and not exercised; preview only.
- [x] Phase 2 clipping follow-up: removed step-card cropping while preserving illustration rounding and automatic card/text heights. Browser checked all text and Google Ads links at 390, 768, 800, 820, 1024, 1280 and 1440px with no overflowing text; related homepage/Features grids pass. Card screenshots at 390/1440 are unchanged below the sticky header. Preview only.
Approved plan: .lovable/plan/audit-fixes-for-gravitypants-com-homepage-pricing-signup-2026-12-24.md
- [x] Phase 1: step cards, contrast, skip link, phone header, pricing buttons.
- [x] Phase 2: performance (videos, Stripe, Tag Manager, images). Second pass 2026-12-24 from the owner's Phase 1 (Performance) brief: strip reels play on hover/tap one at a time, small stills for all 38 reels, seven clips re-encoded under 450 KB, 320px photo copies, Tag Manager on first interaction, no Google Fonts on the homepage, server answer 5-7 s -> about 0.7 s. Open: Lighthouse on the published site after publishing; preview clips and stills for newly added reels are still made by hand; no further script splitting (app scripts about 430 KB) and no CSS trimming.
- [x] Phase 3: popup timing (confirmed: later, as proposed) and examples strip.
- [x] Phase 4: structure, trust and footer. Quote and all four stats stay unchanged by the owner's choice. Not checked: the Directory strip after the shared strip changes.

# Pricing-page FAQs
- [x] Keep all 17 existing questions, add the three supplied missing questions, and shorten answers. All 20 answers verified collapsed initially, opening/closing, keyboard operation and single-open behavior at 1280px and 390px; referral link preserved. Preview only.

# Three plans: Free, Starter, Team (Business retired)
Approved plan: .lovable/plan/three-plans-free-starter-team-business-retired-2026-12-18.md
- [x] Step 1: one plan file (limits, prices, seat add-on, coupons); storage, names and price map derived from it.
- [x] Step 2: database limits, extra seats, kit count, product-link draft counter, Free export rule from plan limits.
- [x] Step 3: Team seat product with monthly and yearly prices (test; copies to live on publish).
- [x] Featured carousel: Team brands featured, existing Business brands stay featured (user chose Team only).
- [x] Step 4: payment handler — unknown price keeps access, seats mirrored.
- [x] Step 5: extra seats in Billing.
- [x] Step 6: Starter ⇄ Team switch with proration; Manage Billing offers only Starter and Team.
- [x] Step 7: Founding member link (/founding).
- [x] Step 8: Business hidden everywhere for new purchases.
- [x] Step 9: every plan name, price and limit shown reads the plan file.
- [x] Step 10: tests and billing check.
- [ ] Step 11: test-mode walkthrough. Run in test-mode Stripe by script: Starter and Team checkouts open, Starter → Team charges $110 prorated, seats on monthly and yearly, monthly → yearly moves seats, founding checkout totals $150 with tax handling on, Business subscription starts and moves to Team with the coupon; signed-in Pricing, /founding, Billing seat card and switch refusal checked. Not done: a real purchase through the checkout form on a fresh account, the payment handler receiving live events, saving seats in Billing. Open: checkout product descriptions in Stripe still carry the old Starter/Team wording (not changed without the owner's say-so). Not published.

# Organic Instagram posting for brands (planned 2026-12-18, not built)
Brands post an exported MP4 to their own Instagram as a Reel from the reel page, no ad spend. Reuses the brand's Meta connection and the caption/hashtag rules staff posting already uses.
- [ ] Step 1: Meta permission — add `instagram_content_publish` (and `pages_read_engagement`) to the Login for Business configuration; brands reconnect once. Waits on the user's Meta dashboard and App Review, which needs the working screens first (memory: Meta App Review requirements).
- [ ] Step 2: Post to Instagram on the reel page (owners/admins, Team): pick the exported size, edit the suggested caption and hashtags, optional cover from the chosen thumbnail, Post. Final confirmation before posting; nothing posts automatically.
- [ ] Step 3: resumable job upload -> processing -> publish, with Posting/Posted/Failed and Try again on the reel's Channels tab, the Instagram link when posted, never the same file twice without confirming.
- [ ] Step 4: caption helper — brand, reel title, description, product link text, up to 30 hashtags from tags; AI suggestion on paid plans only; 2,200 character limit.
- [ ] Step 5 (later decisions): bulk posting, scheduling, Stories, views/likes on Results.

# Google Ads for brand customers
- [x] Bulk send follow-up: review every selected reel, sequential uploads without the silent 20-reel cutoff, per-reel outcomes and failed-only retry. 29 tests pass; signed-in desktop/phone selection, cancel, mixed results and retry checked using isolated responses. No real bulk uploads performed; preview only.
Approved plan: .lovable/plan/google-ads-for-brand-customers-connection-and-asset-sync-2026-12-18.md
- [ ] Step 1: Google access — keys saved 2026-12-18 and Connect Google Ads reaches Google's sign-in with the fixed return address. Still waits on the user: production access for the Google Ads API and consent-screen verification. Real sign-in, upload and Ready state verified end to end on 2026-12-18 with the owner's own account (Gravity Pants ad account).
- [x] Step 2: Connect — Google Ads card on Channels (owner connects, picks the ad account, reconnect, disconnect), fixed return address, return messages. Checked signed in at 1431/1280/820/390px in the "not available yet" state. Not exercised: a real Google sign-in (needs Step 1).
- [x] Step 3: Send reels — Send to Google Ads on the reel page and the Reels bulk bar (MP4 in 9:16, 16:9, 1:1, 4:5), resumable upload, Uploading/Processing/Ready/Failed with Retry on the reel's Channels tab, no duplicate uploads. Rules tested; reel page checked while not connected. Not exercised: a real upload (needs Step 1). Videos go to the Google-managed channel only; choosing the brand's own YouTube channel is left out until its permission is confirmed.
- [x] Step 4: Results tab for Google Ads — brand-scoped read-only reporting, date/campaign filters, spend/conversions/ROAS/CTR, daily chart, currency/time zone, Refresh and recovery states. 35 reporting/navigation tests pass; signed-in disconnected workspace and isolated populated/error/mobile displays verified. Live reporting on the previously connected Gravity Pants account not exercised: current requester belongs to ANN GISH ADS and brian's ads, neither exposes that account. Not published.
- [ ] Step 5: campaigns from a reel, pause/resume/budget, conversion help — separate decisions.
- [ ] Optional, prepared in the plan, not built: A product link with the video (`final_url` column exists, unused), B Search Console per brand, C one Google group on Channels, D suggested titles and descriptions.

# Studio re-layout (ten prompts)
Ground rule: re-layout, not rebuild; settings may move, none removed.
- [x] Prompt 1: shared frame for all five reel steps and New reel; measured at 1440x900 and 1280x800, 870 tests pass. Not clicked through by hand. Not published.
- [x] Prompt 2: control kit built and used in Edit, Photos, Format, Export quality, Share; panels checked in view-only mode at 1280px, slider keyboard change verified. Left in old style for Prompt 8: Format size cards, template tiles, Export size and Save-as cards, Export thumbnail picker, colour swatches, text boxes. Editing/undo not clicked through by hand. Not published.
- [x] Prompt 3: Edit left panel (kit row with Manage popover, Settings/Photos tabs, frame header, six folding sections, 60px collapsed rail, More in the toolbar, photo drop on preview and timeline). Clicked through in a view-only reel at 1440 and 1200px; editing actions (scope pills, Reset frame, Save as look, photo pick, drop) not exercised. Open questions asked: what Save as look and Reset frame should do. Not published.
- [x] Prompt 4: Edit preview (exported-size dots, floating 36px toolbar over the canvas, font cycling, logo Show on, hidden during playback). Checked at 1440px in a view-only reel; clicking/dragging on the preview itself and scroll-to-scale not exercised there. Not published.
- [x] Prompt 5: Photo and Background sections reordered (no Fine-tune fold in Photo; Brand/Neutrals/From this photo rows; 5 gradient tiles). Checked in a view-only reel: controls present, 85% link works, 5 tiles. Not seen: From this photo and Brand rows (that reel had no loaded photo colours or kit), dragging sliders. Not published.
- [x] Prompt 6: Headline, Subline, Logo, Timing & transition sections; timeline chips open the Timing section on laptops (popovers stay under 1000px). Checked in a view-only reel by keyboard. Not exercised: Brand style with a kit that defines one, AI suggestions, uploads, logo toasts. Public Features/Home copy still mentions "Fine-tune". Not published.
- [x] Prompt 7: timeline rebuilt on every step (legend, transport, tools; ruler, proportional photo blocks, chips, playhead; read-only on Format/Export/Share). Checked in a view-only reel: sizes, transport, keys, playback follow, chip opens Timing, read-only steps. Not exercised: ⋯ menu, Duplicate, + Frame, drag reorder (need an editable reel). Not published.
- [x] Prompt 8: Format, Photos, Export, Share re-laid in the frame (stage size switches, Photos timeline ⋯ menu, Save as chips, Quality switch, Share file list + Download all, top-bar primary on Share; old two-card layout code removed). Checked view-only at 1440: wording, switches, at-least-one format, Quality, Share list. Not exercised: uploads, ⋯ menu actions, a real export, downloads, publishing from the top bar. Help page Share screenshot is now out of date. Not published.
- [x] Prompt 9: tooltips — built (one map in app-ui/tips.ts, Help switch); settings hover not exercised on an editable reel.
- [x] Prompt 10: QA at 1440×900 and 1280×800 on an editable copy — passed after fixes (Draft offer no longer resizes the preview, same preview size on every step, tooltips on every control). Not exercisable: Brand style / Off brand / Reset, because no Brand kit in the test workspace has a text style.

# Suite regression fixes
## Approved plan-card wording
- [x] Align Starter/Business public and in-app cards with shared checkout catalogue copy; upgrade prompts already agree, 22 billing tests pass and Pricing verified at 1440/390px. Stripe preview/live products hold separate outdated descriptions, left unchanged as requested; actual checkout still reads those provider descriptions. Prices, limits, rules, Team and Simple unchanged. Not published.

- [x] Correct the six stale font, measurement and search-metadata tests; full suite passes (716 passed, 3 skipped). Application behavior unchanged; not published.

# Header search monitoring fix
- [x] Connect desktop/mobile header search to Reels URL state; verified real reel filtering, clearing, synchronized inputs and navigation from Channels on desktop/mobile; 22 regression tests pass. Not published.

# Meta connection diagnostics
- [x] Record the failed token-exchange response without exposing credentials; keep the dialog and exchange redirect identical.
- [x] Save active connections despite optional business/permission lookup failures and retry those fields during health checks.
- [x] Require a 32-byte decoded token key and show step-specific Meta errors with Try again on Brand home.
- [x] Run 17 Meta regression tests and verify callback errors, token_exchange redirects, retry, and Brand home recovery on desktop/phone; build healthy.
- [x] Replace Meta's rejected app credentials; a harmless invalid-code probe now reaches code validation, confirming Meta accepts the app secret.
- [ ] Complete the real hosted Meta sign-in; awaiting the user's Facebook approval after retrying.

# Meta review follow-up
- [x] Update December privacy disclosures for Meta connections and the site's existing analytics; identify publishing/reporting as future uses.
- [x] Extend private deletion receipts and expose the requested status URL while preserving old links; signed callback and public desktop/phone read-back verified.
- [x] Make empty Instagram choices clear and nonblocking; signed-in Save/reload succeeds without Instagram, 15 Meta tests pass and missing-code/privacy navigation verified. New page changes await publishing.

# Meta App Review corrections
- [x] Add an atomic Meta data-deletion receipt and a working public confirmation-code status lookup without exposing account details.
- [x] Align privacy instructions and the App Review checklist with the working connection/asset pickers; use canonical dashboard URLs and include Instagram access. First review omits ad publishing and engagement permissions.
- [x] Verify the signed deletion callback JSON, real connection removal, status form/read-back, invalid codes, public pages, six tests and desktop/phone layout; temporary records removed and build healthy.
- [ ] Run live Meta sign-in/App Review submission — the previous version was published; awaiting the user's Meta dashboard/test-business steps. This follow-up needs publishing before its hosted checks.

# Launch video correction
## Featured reel frames and phone banner spacing
- [x] Remove screen letterboxing across featured reel displays and halve saved banner spacing on phones; real 1080×1350 weekly reel verified on desktop/phone, saved 160px spacing renders as 80px on phones, 17 homepage tests pass. Preview only.
## Homepage top section
- [x] Match Directory's compact desktop height and preserve selected reel ratios; eight tests pass, real NOMOS square reel verified on desktop/tablet/phone without cropping or overflow. Smaller screens grow to fit the homepage copy.
## Gravity Pants logo refresh
- [x] Replace Gravity Pants branding with the supplied Illustrator logo across shared headers, sign-in, email headers, browser icons, social covers and future export watermarks; public desktop/phone checks and 19 regression tests pass. Signed-in app check blocked by session service 503. Existing videos and screenshots retain their recorded artwork; preview only.
## Google Ads analytics
- [x] Add staff-only live Google Ads reporting and dedicated Analytics tab; signed-in real account data, date filters, CSV and mobile layout verified; four reporting/tag tests pass. Preview only.
## Product-link AI public pages
- [x] Describe page understanding, fact/photo review and three story drafts on Features, How it works, homepage, Pricing and Help; preserve paid-only availability and existing pricing. Verified all five pages at desktop/phone sizes with no overflow; 25 pricing/metadata tests pass. Preview only.
## Agent integrations
- [x] Add protected workspace/ad reading tools, consent and sign-in return handling, plus browser-local ad search. Manifest generated; safe-return tests pass; signed-in approve/deny, OAuth exchange and real workspace/ad reading verified with the allowed hosted Origin substituted for localhost. Unsigned requests rejected; build OK.
- [ ] Republish to expose the new agent integrations on the hosted app; verify the full hosted sign-in/consent flow after publishing. Existing account service retained; OAuth server newly enabled.
## Stage desktop layout
- [x] Move tags and Save beneath the reel on desktop; verified reel-width tag alignment, expand/collapse and next-arrow navigation, with phone layout unchanged. Preview only.
## Brand owner dashboard layout
- [x] Give reel details, actions and product editing separate full-width rows; signed-in desktop/phone checks confirm contained product inputs, full-width tabs and no dashboard overflow. Preview only.
## Current monitoring fixes
- [x] Repair brand approval and legacy mood-link trigger; rollback-only six-mood approval creates the draft and all links, with staff access protections unchanged.
- [x] Repair 4:5/5:4 Directory mappings and explicit 4:5 carousel sizing; 19 tests pass and Sail Racing's portrait grid thumbnail verified. Carousel sizing awaits publishing.

- [x] Replace the launch film’s Aro segment with its corrected reel, preserve the rest of the film, and provide a versioned download.
- [x] Update the website preview video asset; verified corrected AW 26-27 wording, all scenes, 19-second 1080p output and three video schema/sitemap tests. Not published.

# Referral program page
- [x] Add a public referral guide and link it from the shared Pricing and Help FAQ.
- [x] Verify both FAQ links, export illustration, sign-in destination and desktop/phone presentation; 24 pricing/search tests pass and build is healthy.

# Product-reel search metadata
- [x] Write unique titles, descriptions and accurate structured data for all 37 Gravity Pants sitemap entries.
- [x] Verify all 37 server-rendered pages and browser titles; preserve existing video, article and pricing data. Six tests passed and build is healthy.
- [ ] Publish the search metadata — awaiting explicit publishing approval.

# Gravity Pants pixel
- [x] Add website-visit measurement with regional advertising consent, withdrawal and privacy disclosure.
- [x] Verify allowed transmission, rejection, saved-choice history and host exclusions; 18 tests pass and build is healthy. Browser test received a 200 response for PageView; Meta stats still empty, so provider receipt remains unverified.
- [ ] Publish and verify the live installation — awaiting explicit publishing approval.

# Photo-to-video article
- [x] Correct 5:4/16:9 guidance, add manual Instagram posting steps and a contextual How it works link; preserve Château Méaume visuals.
- [x] Verified contextual-link navigation, format advice, manual posting instructions and retained images in the preview; build passed.

# Admin client replies
- [x] Add staff-only reply sending, saved reply history and clear delivery outcomes.
- [x] Verify permissions, retry safety and signed-in sending to the staff account; email log confirms sent, and Answered status/reply history survive reload.

# Public-site performance
- [x] Add staff-only client onboarding with shared Directory/Aimanté brand details and explicit workspace linking; verified private draft creation and Directory read-back as info@gravitypants.com, with 28 regression tests. Private verification rows removed after testing.
- [x] Recheck public asset Cache-Control: tested immutable assets return one-year caching; media, brand-assets and site-reels buckets remain private, unsigned downloads and anonymous signing are denied.
- [x] Rank 1: verified hashed bundles/CDN media already have one-year immutable caching; moved active icons/share artwork to immutable CDN URLs while preserving old links and private-file protections.
- [x] Rank 2: compressed three public MP4s by 81–85% with unchanged dimensions/durations and three blog photos by 31–57%; verified headers, blog images/animation and existing WebM playback, plus 21 regression tests. Sandbox Chromium cannot decode H.264, so optimized MP4 browser playback remains unverified; local decoding/frame checks passed.

# Shopify reel styling
- [x] Preserve template logo settings across creation, uploads and size changes; repaired six existing Shopify reels.
- [x] Add shared editor Style controls with immediate preview and saved changes.
- [x] Preserve slide styling during add/remove/reorder; reset styling without changing photos or words.
- [x] Run regression tests and verify real shop-scoped saving/reload at desktop and phone sizes. Actual Shopify-admin incognito embedding remains a merchant-side check.

# Getting started tutorial
- [x] Replace tutorial mockups with twelve real app screenshots; verified Help entry, loaded images and desktop/phone display. Shopify is image-free pending a real in-store screenshot.
- [x] Add shared guide/Help content and thirteen illustrated sections.
- [x] Add private guide route, desktop/mobile navigation, Help entry points and support dialog.
- [x] Verify signed-out redirect and signed-in guide, metadata/sitemap exclusion, section history/focus, Help links/support dialog, 375/768/1440px layouts and 12 existing rule tests.
- [x] Add Tutorial row to the phone ☰ menu for signed-in users, between Billing and Help.
- [x] Add a Tutorial link next to Templates on the Your Ads home screen; verified desktop/phone display and that it opens /app/guide.
# Reel description length
- [x] Raise the reel description limit from 120 to 300 characters everywhere it is used; verified the admin Directory box accepts 300 and the share validator rejects 301.

# Google services
- [x] Tag Manager loader on public Gravity Pants pages (off until container ID supplied).
- [x] Google Analytics browser tracking using saved Measurement ID (live on gravitypants.com after publish).
- [ ] Analytics report reading in admin — needs the Analytics connection.
- [ ] Merchant Center product feed.
- [ ] Google Business Profile — check eligibility (online-only businesses can't list).

- [ ] Publish so GA4/GTM send visits; confirm in admin dashboard (GA report reading needs Analytics "Read insights" connection)

# Admin Marketing Hub
- [x] Add batch client selection, existing client updates and confirmed deletion; verified free-plan assignment, pause/unpause, deletion confirmation and read-back on two temporary clients, with two audit entries per action. Temporary clients and staff access removed; desktop/phone checked, 19 tests pass. Existing public-reel retention differences flagged separately; not published.
- [x] Add all-time invitation opens/clicks, unique rates, per-brand figures and Refresh to Analytics → Newsletter; verified three real sent invitations (23 opens, four clicks), Convive's row, Refresh and desktop/phone layout. 26 tests pass; not published.
- [x] Add styled follow-up review with original reel, recipients, desktop/phone views and Back to edit before final approval; verified on the remaining TRUTH NYC invitation without sending. Convive is already marked Followed up, so its one-follow-up action is unavailable. No email sent; not published.
- [x] Ground invitation follow-ups in the exact sent Gmail message, including Gmail-replaced message IDs; signed-in Convive draft correctly refers to the already-created preview. Original-email and sending safeguard tests pass. No email sent; not published.
- [x] Allow an explicitly approved follow-up with updated wording and the original saved reel; Convive's original-reel checkbox verified, existing one-follow-up limit and thread preserved. No email sent; not published.
- [x] HTML email option: Standard / Custom HTML / Saved template on Gmail and Campaign Monitor, server-side cleanup (scripts, handlers, frames, forms removed; https only; size and alt warnings; plain-text part), required footer, merge fields that block sending until filled, desktop/phone previews, staff-only templates, audited "Send test to me". 16 new tests pass; template editor checked at desktop and phone. No email sent.
- [ ] Verify "Send test to me" and a custom HTML Gmail send — blocked: reconnect the Gmail connection with hello@gravitypants.com.
- [ ] Sending-domain checklist for gravitypants.com (owner): one SPF record including Google and Campaign Monitor, Google and Campaign Monitor DKIM, a DMARC record, Campaign Monitor sending-domain verification.
- [ ] Optional later: "Send one by one" with a saved introduction template, per-recipient approval and a daily Gmail cap (default 30).
- [x] Correct Campaign Monitor content URL deployment selection and add exact-HTML preflight; 20 tests pass and build OK. Signed-in original one-recipient Invitation attempt safely stopped before provider creation because hosted content remains unavailable.
- [x] Published script-free email content and sent the approved Invitation test to info@ippawards.com; signed-in UI and Campaign Monitor sent-campaign records confirm one recipient, with accepted audit receipt. Inbox arrival remains unverified.
- [x] Add Campaign Monitor list delivery alongside Gmail with staff checks, stored final approval and atomic duplicate protection; 16 tests pass. Verified real Brands list (36 active subscribers), desktop/phone review and cancellation, and unsigned content 404; no email sent.
- [x] Published Campaign Monitor integration and verified the approved real Invitation campaign in Campaign Monitor’s sent records; one recipient only.
- [x] Add staff-only brand outreach drafts with website context, editable email/DM outputs and copy/download controls; never send automatically.
- [x] Add real traffic/signup/export diagnostics with prioritized experiments and explicit attribution limitations.
- [x] Verify staff access, real generation, analytics read-back and desktop/phone presentation; tested as info@gravitypants.com, non-admin access denied, draft editing/download confirmed. Not published.
- [x] Add single-recipient Gmail sending with final approval, audit-backed duplicate protection and sender visibility; keep DMs manual. Nine safeguard tests pass; build OK.
- [x] Verify real signed-in draft generation, blocked Gmail state and desktop/phone layout; no outreach sent.
- [ ] Verify live approval/cancellation and Gmail send/read-back — connected Google account reports “Mail service not enabled”; requires an active Gmail inbox. Preview only.

# Directory
- [x] Add confirmed, staff-only draft brand deletion; preserve invitations, ads and media, protect live reels and permission records. Temporary staff-account creation/cancel/delete/reload verified at desktop/phone widths; all 148 Directory tests pass (3 skipped), temporary rows/access cleaned up. Preview only.
- [x] Make admin All Directory reels and Brand pages collapsible with independent searches; signed-in real searches, no matches, clearing, toggles and preserved Manage state verified; five existing tests pass and preview builds without errors. Preview only.
- [x] Preserve Directory text, brand, mood and category filters when opening stage reels; verified real search/brand/mood entry and reload, with 10 regression tests including selections beyond 240 matches. Preview only.
- [ ] Automatically announce new /blog articles as Instagram feed posts, tagging credited photographers using verified Instagram handles — blocked: existing Meta connection lacks Instagram publishing permission and returns no linked Instagram account; requires a professional Instagram publishing connection. No posting automation enabled.
- [x] Randomize the Directory grid per visit: seeded shuffle in directory_faceted_search (stable while paging, reshuffles each visit); verified two preview visits show different orders. Live in the database now; page code ships on next publish.
- [x] Fix Cloud Down Hood export download link
- [x] Stage view "← Directory" now opens the top of the grid (clean address) instead of the browser's Back step, so ?page=… no longer follows you home. Verified in preview: /stage → / with no page param. Preview only.
- [ ] Aimanté Google ad: goal visits, $10/day; next: locations, research, campaign type

# Discovery plan
- [x] Correct category links with tracking/preview parameters; confirm updated public intros and Food & Drink hint; group/create/rename subcategories and save validated brand assignments. Signed-in create/rename/reload and real brand assignment read-back verified; temporary data removed and original assignment restored. Desktop/phone checked, 18 tests pass. Page changes await publishing.
- [x] Trim public filters to Category, Brand and Mood; search tags and 12-per-click loading unchanged. All three panels, real category selection and phone sheet verified; 37 regression tests pass. Preview only.
- [x] Step 1: filter counts, hide empty values, on-screen autoplay, headline mood end dates; draft accepted into main, 4 headline-mood tests pass, signed-in admin settings and live Directory verified (12 per click kept). Preview only.
- [ ] Step 2: reclassify categories in a fresh draft.
- [ ] Step 3: migrate reel tags in a fresh draft.
- [x] Add Awe (Dramatic family) to the master mood list and the Art & Photography selection; Calm and Timeless were already linked. Migration 0057 committed, signed-in Admin → Moods verified.

# Invited brands: reel to own Shopify store
- [x] Rights tick box on invite approval (stored with time, wording version, email).
- [x] After approval: add to Shopify / download or embed; copy into the brand's own account once per invite, invited email only.
- [x] Connect store, pick own products, per-product results with retry; download and public Aimanté embed code.
- [ ] Real end-to-end run with a live Shopify store and a real invited brand account (not tested).

# Outreach Cc and known contacts
- [x] Add validated Cc recipients, approval summary, stored recipients, follow-up prefill and supplied-name greetings.
- [x] Add per-email Known contact footer exception; 49 tests pass. Real draft generation, approval/cancel, invalid Cc, To overlap, deduplicated summary and warm/cold previews verified; stored Cc follow-up prefill and edits checked, desktop/phone screenshots reviewed. No email sent; temporary records/access removed. Preview only.

## Admin directory panels
- [x] Make every Directory review section collapsible and closed by default; signed-in check confirms all five start closed and open on click. Preview only.

# Aimanté newsletter
- [x] Add the once-per-visitor popup, mobile bottom sheet, compact footer signup and separate Campaign Monitor audience sources.
- [x] Add the admin Aimanté tab, editable copy, enable switch, featured-reel override and analytics events.
- [ ] Connect the separate Aimanté audience and verify real subscription delivery; audience creation awaits the user's choice.

# More like this card treatment
- [x] Give the stage page's "More like this" the same cards as the brand pages' "Discover more brands" and show 6 in both sections; browser check confirms 6 cards at 150x188 (4:5), 8px radius, cover fit on both pages, and 150 Directory tests pass. Preview only.
- [x] Rename the stage section to "Discover more brands", match the brand page's 22px heading, and make both sections' thumbnails square; browser check confirms 6 square 150x150 cards under identical headings on both pages, 150 Directory tests pass. Preview only.

# Channels redesign
- [x] Matching cards, collapsed Meta summary and inline return banners.
- [x] Searchable 20-row Send reels list and updated Channels navigation.
- [x] Verified dialogs, connected summary, attention fix, budget rejection, search and 20/25-row paging with temporary fixtures on desktop/phone; 44 tests pass and preview is clean. Live provider authorization/sends were not performed.

# Signed-in navigation restructure
- [x] Four shared navigation items, active reel state, permanent legacy redirect declarations preserving query/hash; browser checked all five URLs.
- [x] Updated reel wording/help links, retained brand reel sending and per-user Results tab; desktop/phone checked, four titles verified, 79 tests pass.
- [ ] Live Meta authorization and publish-to-campaign check: blocked by no Meta connection in the checked workspace; callback destination and publishing/reporting regression tests pass.

# Team-only channels
- [x] Enforce Team access for website connections, sending and unified Results; verified OAuth returns and queued Meta work recheck billing, downloads and standalone Aimanté insights unchanged.
- [x] Update Pricing, Features, How it works, brand information and shared public/in-app tutorials and FAQs.
- [x] Verify real signed-in reel and Team screens, non-Team upgrade screens/dialogs and phone layouts; relevant tests pass. Full suite: 704 passed, 3 skipped, 6 unrelated failures (font-loading, gtm, page-structured-data, video-schema-stable, video-sitemap). Not published; no provider connections or sends performed.

# Editor top-bar cleanup
- [x] Simplify both menus, move Help beside More, and move staff publishing under Directory sharing without changing save or undo behavior.
- [x] Checked all five steps as staff and a normal user at 1440, 1280 and 390px; Help opens, staff rows stay private, the publishing dialog opens/cancels without sending, and empty New reel menus stay hidden. No runtime errors or horizontal overflow; 24 tests pass. Not published.

# Brand kit size override repair
- [x] Share kit application between Edit and Format, refresh per-size logo/font identity, preserve replaced logos and missing fonts, and repair stale linked reels once with autosave/Undo.
- [x] Thirty regression tests pass; normal test reel verifies all-five-size saved repair, one-step Undo/Redo, switching in Edit/Format, reload, export preview, replaced-logo notice and Use the kit logo. Test records removed; not published.
- [ ] Verify and autosave repair on the real Ciutadella Bag: stale Purl Soho square logo confirmed, but requester session is read-only with different workspace kits; signing in as its owner requires unavailable approval. No real client record changed.

# Placeholder text export and advertising block
- [x] Reuse per-size text detection to block Export and new Meta publishing, with photo/panel Edit links and timeline markers; keep empty text, saved downloads and staff templates valid. Shared encoders and Shopify export start also block before encoding or spending allowance.
- [x] Read new-ad, confirm/retry, video swap and queued Meta paths and add checks; read existing downloads, legacy site media and staff template paths without changing settled exports/ads. Full suite: 780 passed, 3 skipped; build OK. Signed-in customer verifies square override block, Edit headline link/dot, cleared textbox autosave and enabled Export, plus phone layout without overflow or runtime errors. Meta delivery not exercised against a live ad account. Do not publish.

## Brand kit style and voice
- [x] Optional kit style/voice columns, Brand kit editor sections, new-reel styling, explicit Apply style toast, kit-only swatches, voice in copy suggestions with banned-word filter; tests. Not published.

# Edit panel simplification
- [x] Regroup text, photo and logo controls with remembered Fine-tune, Photo-only Background access, kit compliance markers and one-step reset.
- [x] Verify a signed-in test reel at 1440/1280/390, all-size reset read-back, one-step Undo, remembered Fine-tune, background access and all four panels; no runtime errors. Full suite: 791 passed, 3 skipped; preview healthy. Not published.

## Draft this reel
- [x] AI draft of order, text and position (3 variants, previews, single undo, Replace my text, paid-gated, fit repair); tests. Not published.
- [x] Add atomic server-counted 20 attempts per workspace/UTC day, cancelled-attempt counting, staff exemption and reset message; 16 drafting tests pass including Free-plan rejection, and signed-in capped workspace shows next-midnight notice without AI. Temporary fixtures removed; preview healthy. Estimated per press (three variants): 0.5–1 Lovable credit at 6 photos, 1–2 at 12, variable with text/reasoning. Not published.

## Creative brief
- [x] Optional named/workspace brief with database-enforced 1,500-character/5-message limits; transient Draft note; server-read grounding and same-pass evidence checks for Draft/Suggest. Starter and named-kit saves survive reload; real drafts and chosen text autosave verified on desktop/phone. Full suite: 819 passed, 3 skipped. Temporary fixtures removed. Not published.

## Reel words: one source of truth
- [x] Shared writer/reader for words; base text = main size; repair of existing reels (visible words unchanged, hidden starter text cleared); no stored starter text on new frames; Draft returns and maps both lines, shortens sublines before dropping and lists photos that lost one; Saved only after confirmed writes, error with Retry otherwise. Real draft verified through reload; full suite 837. Not published.

# Shopify scheduled plan changes
- [x] Read and persist the Partner API pending plan without changing active allowances.
- [x] Show the scheduled change on Shopify home and welcome; 101 Shopify tests pass and both pages verified with isolated responses. Real Shopify scheduled change not exercised; preview only.

# Mood discovery improvements
- [x] Add up to two recognised mood cues and family discovery shortcuts in shared public reel popups; retain every existing tag.
- [x] Verify exact-mood and family discovery navigation at 1280px and 390px; both open matching live reels.
- [x] Raise reel mood cap to five in all pickers and the server trigger; keep brands uncapped. Migration 0110 applied; tests verify five plus non-mood tags accepted and six rejected for both reel types.

# Homepage audit Phase 6: offer and trust
- [x] Hero offer line, "Reels featuring" brand line, stats from product numbers, Starter/Team primary buttons, wider two-column Team card. Checked at 1440, 1280, 1024, 820, 390 and 360px; preview only.
- [ ] Testimonial is hidden until the owner supplies a real name, role and company (question asked).
