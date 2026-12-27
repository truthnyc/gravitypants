<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Stillframe architecture rules

- MCP tools use OAuth client tokens and caller-scoped RLS in src/lib/mcp; WebMCP tools stay with visible controls and shared telemetry, so assistants never bypass account permissions or normal confirmations.

- Product page extraction resolves explicitly linked variant offers; unqualified product groups are available if any variant is in stock, and unidentified requested variants stay unknown to avoid borrowing another variant's stock.

- Brand-owner published reel rows separate identity, actions and product editing into full-width grid rows; product inputs use shrinkable grid tracks so action buttons cannot squeeze the form.
- Stage desktop tags and saving sit beneath the reel in its center grid track; phone detail placement remains unchanged through shared controls.
- Stage loaders preserve Directory text, brand, mood and category filters with the same seed and page through matching results, so arrows never broaden a search or lose a selected reel beyond page one.

- Project/frame data uses `data.ts` autosave; strip popovers reuse Inspector panels and editor undo actions to avoid parallel logic.
- Types/constants live in `types.ts`; `format-settings.ts` resolves size visuals and shared motion for preview/export parity.
- Media URLs: `getMediaUrl()` in `media.ts`. Colors: semantic tokens in `src/styles.css`, never raw colors.
- Share `ReelPopup`, `HoverReelPreview` and `ConceptReelNotice` for consistent reel UI.
- Preview/export share `renderAt()` in `src/render/renderFrame.ts` to match.
- Exports: private media storage, listed from storage; GIF limit 500MB.
- Export frame validation lives in `export-validation.ts`; explicit solid or configured gradient backgrounds are valid without a photo, while incomplete photo frames remain blocked.
- Export: finished files are kept 30 days; the daily `cleanup-old-exports` App Workflow has no URL trigger, so outsiders cannot start deletions.
- Accounts: authenticated routes call `ensure_workspace()`; the gate verifies membership before restoring a per-user workspace preference. Data reads `getWorkspaceId()`, not a constant — reloads preserve the selection safely.
- Privacy: every table uses RLS via `is_workspace_member()`; media paths start with `<workspace_id>/`, exports add `exports/<project>/<stamp>/`; storage policies check the first folder.
- Client RPCs use granted public SECURITY INVOKER wrappers over non-exposed private definer implementations; preserve identity/workspace guards and RPC names to keep RLS and account access safe.
- Brand approval validates master mood membership without a three-mood cap; Directory search and carousel sizing support all five video ratios to keep stored metadata and presentation consistent.
- Billing: per-workspace in `workspace_billing` (synced only by /api/public/payments/webhook), plans in `plans`; export gating via SQL `export_status`/`record_export` plus a restrictive storage policy on `<ws>/exports/` — the browser is never trusted for plan status.
- AI calls go through `src/lib/ai/gateway.server.ts`; the billing helper is `diagnoseBilling` in `billing-help.functions.ts`, owners/admins only.
- Invitation reel editing stores the staff-selected source in `brand_outreach.preview_project_id`, uses existing time-limited support editing, and replaces only unapproved invitation previews after confirmation; Never infer source from filenames or publish during editing.
- Marketing Hub actions live in `admin.functions.ts`, verify staff before privileged reads, audit requests, and use fixed Firecrawl extraction plus the native Gateway SDK; Gmail and Campaign Monitor sends require final approval and an atomic audit claim to block duplicates. Campaign Monitor uses server-stored list reviews and short-lived hashed-token content URLs; no subscriber imports, while DMs stay manual.
- Campaign Monitor content URLs use the matching stable preview/production deployment, never a hardcoded custom domain; fetch and compare approved HTML before creating a campaign so unpublished content cannot trigger provider rejection.
- Brand Campaign Monitor uses `lib/campaign-monitor`: workspace-owned encrypted keys, Team/admin-checked draft review, atomic creation receipts and expiring hashed content links; no sending endpoints or staff credentials, so brand drafts cannot send or cross accounts.
- Brand kits: `brand_kits` (logos in private `brand-assets` bucket, `brand-assets:` path prefix for `getMediaUrl`); ads link via `projects.brand_kit_id`; `effectiveKit()` merges over the legacy `brand_kit` row (workspace ad settings only). Gated by SQL `brand_kits_enabled()` in RLS.

- Support: tickets in `support_tickets` via `submitTicket` server fn; priority set by SQL trigger from the plan (never the browser); each ticket emails help@gravitypants.com.
- Support replies use staff-checked `adminReplyToTicket`, persisted `support_ticket_replies` and the fixed support-reply email; derive the recipient from the original ticket and reuse reply IDs for retry idempotency so browser input cannot select recipients or duplicate sends.

- Public art uses `public/site-art`; site video uses shared `FeaturedAdVideo` and CDN pointers.
- Public media variants use immutable CDN pointers; `public-media.ts` maps only exact known public video URLs so private/signed files and new uploads remain untouched. Fixed-name artwork stays available for old links; active icons/share covers use immutable pointers for safe year-long caching.
- Directory media uses revision-specific paths outside exports; Share posters keep native resolution. Staff approval promotes reviewed pending files or explicitly reviewed latest project exports, clears old preview clips and preserves old files; staff replacement rechecks export/live identity to prevent stale approvals.
- Admin onboarding reuses `adminCreateBrand` for a single shared Directory/Aimanté brand identity; existing client workspaces are selected explicitly, otherwise editorial ownership is used until handover. Staff onboarding never provisions Shopify, grants a plan or publishes; only the approving brand may claim its preview (`claim-reel.functions.ts`).
- Reusable kits: ads made from an `is_reusable` template store `projects.template_id`; `KitAgain.tsx` (useKit/KitAgainButton) drives the label, search and "Make another" (`/app/templates/$slug?from=<ad>` prefills text, no photos) from one place.
- Staff role: `user_roles` (enum app_role, admin) checked via `has_role()`; `is_platform_admin()` wraps it; staff area at `/admin` (`_authenticated/admin/`) 404s non-admins — roles never live on profiles.
- Site reels/homepage photos: private `site-reels` files, signed links; home banner/Example of the week in `site_settings`, bundled defaults. Project logos: light/dark artwork, per-frame visibility, auto/light/dark; drawn by `renderAt`.
- Brand requests use validated server inserts and shared persistent hashed-visitor limits; only admins read/update. Private approval SQL atomically creates a draft with category/mood links; SQL website uniqueness blocks races. Invites matching their own website pass `websiteTaken`; SQL approval links the existing brand, avoiding duplicates.
- Free plan is usage-based (no time limit): SQL `export_status` returns `trial`, `watermark`, `clean_left` and `referral_credits`; the UI reads these flags, never `trial_ends_at`. Referral credits are awarded and spent only inside SQL `record_export`; Business grandfathering uses `workspace_billing.grandfathered_exports`. Pack checkout re-checks the paid tier server-side (`canBuyPacks`).

- Folder rules: see `AGENTS.md` in src/components/editor, src/render, src/lib/stillframe (billing details), src/lib/directory and src/routes/_authenticated/admin.
- Directory greetings use hosting geo or browser GeoJS, then server weather; no stored location or shared cache. Reduced motion removes transitions, not word rotation.
- Admin analytics: public visits go to `page_views` (anon insert) via `src/lib/site/track.ts`; sign-up UTM in user metadata; `analytics.server.ts` feeds the Analytics page and deduped Monday `/api/public/weekly-report`.
- Advertising uses one browser-only Pixel and Google tags behind shared regional consent on exact Gravity Pants and Aimanté public hosts; Aimanté's Google Ads tag loads before the Pixel strips query strings so click IDs survive. Keep consent history, cross-tab withdrawal and private/Shopify/embed exclusions so measurement cannot expose customer content.
- Shared `SiteHeader` (site|app) delegates Aimanté to `AimanteHeader` regardless of session; `AimanteShell` shares its logo/footer with auth. Directory links use `SHOW_DIRECTORY`.
- Website reel favorites use own `site_reel_favorites` rows via `SiteReelHeart`/`useSiteReelFavorites`; Favorites includes Directory reels.
- Gravity Pants brand popups share `BrandReelThumbnail`, with metadata-preloaded, intrinsic video dimensions for both thumbnails and playback so original reel proportions are never cropped to a square.
- App/SSR failures share dependency-free `ServiceUnavailable`.
- Search landing pages: content in `src/lib/site/search-pages.ts`, one `SearchPage` layout and route factory; add pages via data plus a thin route file so copy, SEO and FAQ data stay in one place.
- Gravity Pants sitemap metadata is authoritative in `src/lib/site/page-metadata.ts`, applied by `siteHead`; preserve its page schema when adding route-specific article, pricing or video scripts so every listed page has consistent search metadata without replacing specialised data.
- Scope Aimanté by site; `brand-page` helpers centralize brand rules.

- SVG uploads share `svg-safety.ts` before preview/storage, including Directory server uploads, to remove active content.
- Strict export fonts; FontPicker uses Drawer/Popover. Export components share size/quality/estimate rules for parity.
- Shopify uses shared editor controls/format helpers with shop-verified saves; its font picker core avoids account hooks to keep iframe identity Shopify-only.
- Store-private templates use `templates.shopify_stores`; all Shopify selection/mutation paths filter by the verified shop, website RLS/pickers exclude assignments, and thumbnail links are signed only for authorized templates to prevent cross-store disclosure.
- Google font catalog is shared server-side; account/Shopify entries verify their own identities.
- Tutorial/Help share `guide.ts`; `GuideScreenshot` uses CDN captures cropped for privacy, independent of the editor.
- Public referral instructions live at `/referrals`; shared plan FAQ entries carry typed optional guide links so Pricing and Help point to the same explanation.
- Google video schema points at permanent `/api/public/reel/$id/{video|poster}` links that redirect only published/live Showcase reels to fresh signed files, so search listings never expire while storage stays private.
- Video markup lives only on `/reels/$slug` watch pages (slugs from `watch.ts`, VideoObject from `videoObject()`, sitemap entries from `watchPages()`); galleries just link there, so each video is listed once on a page where it is the main content.
- Watch-page videos constrain both width and viewport height for every format without cropping, so the complete player stays prominent on shorter screens.
- The `/embed/reel/$id` player runs the root shell in bare mode (no auth listener, page tracking or notices) because other people's sites frame it where the browser blocks stored sign-in data; keep that route free of app-wide boot.
- Reels (`/app/reels`): `listReels` reads trigger-kept summary columns only, keyset-paged via `lib/reels/query.ts`, virtualized; pills use `app-ui/StatusBadge`, errors `lib/errors/friendly.ts` — fast and consistent at scale.

- Blog drafts and editorial notes stay staff-only in `blog_drafts`; explicit publishing copies whitelisted content to `blog_publications`, so saved edits never alter public content. Staff actions remain in `admin.functions.ts`; public blog and sitemap use publishable-key reads of snapshots only.
- Blog figures store validated screenshot/reel/upload references, captions and section anchors in the draft document; uploads stay in private `blog-visuals`, staff reads or public snapshot reads alone sign them, and `BlogArticle` shares figure placement across previews and published articles so saving cannot expose new visuals.
