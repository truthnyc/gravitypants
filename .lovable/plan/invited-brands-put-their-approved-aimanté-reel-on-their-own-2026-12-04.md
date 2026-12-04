# Invited brands put their approved Aimanté reel on their own Shopify store

Product videos only (no theme blocks). The directory reel stays editorially owned; the brand gets its own copy.

## Flow
```text
Invite page -> watch -> tick photo-rights line -> Approve my reel (stores confirmation)
   -> "Add this reel to your Shopify store"   |   "Not on Shopify? Download or embed it"
   -> sign in / create account (brand does it)
   -> copy reel into brand's own workspace (once per invite)
   -> connect Shopify (existing OAuth, skipped if already linked)
   -> pick products (search own store, multi-select)
   -> free MP4 export -> add as product video -> per-product result + retry
```

## Phase 1 - Approval confirmation
- Invite view in `src/routes/aimante.join.tsx`: add the rights line as a required checkbox above Approve my reel (wording to refine with you).
- `applications.functions.ts`: store `rights_confirmed_at`, the exact wording + version, and the approver's email on the `brand_outreach` row (server sets the time).
- After approval, the thank-you state shows the two new buttons; both carry the invite token through sign-in (stored as an intended path, never as a protected OAuth redirect).

## Phase 2 - Copy into the brand's workspace
- New `src/lib/directory/claim-reel.functions.ts` -> `claimInvitedReel({ token })`, signed-in only:
  - verifies the token is valid and approved, and the signed-in email matches the invite recipient or application email (open question 1);
  - inside the handler, loads the source project, frames and media with the admin client, copies files to `<brand_ws>/photo/...` (and logo/badge images), creates a project + frames in the caller's workspace, rewriting every media reference including `frames.format_overrides` and `custom_formats`;
  - records `projects.source_directory_reel_id` and `projects.source_outreach_id`, `projects.free_extra_export boolean` (server-only).
- Idempotent: unique index on `projects(source_outreach_id)`; a repeat call returns the existing copy. Storage copies use deterministic paths so retries overwrite rather than duplicate.
- Nothing editorial is returned to the browser beyond the new project id.

## Phase 3 - Connect Shopify and pick products
- Reuse `startShopifyConnect` / connect route with a `return` back to a new page `/app/claim/$projectId` (wizard: Connect -> Products -> Send).
- Reuse existing `searchShopifyProducts` in `brand-home.functions.ts` for the picker (name, image, handle; search; multi-select).

## Phase 4 - Free export and product videos
- Export runs in the browser as today (`renderAt`/`exportMedia`), no watermark for this project's first export.
- SQL (`export_status`/`record_export` and the storage policy on `<ws>/exports/`): if the project has `free_extra_export = true` and no earlier free-extra usage row exists, allow it, insert `export_usage` with `free_extra = true`, skip referral/extra-pack deduction and referral award, and exclude `free_extra` rows from the `used` count. After that, the flag is spent and normal plan rules apply.
- `sendToShopify`: add a copied-reel branch that accepts any product id **only if** it belongs to the workspace's linked store (verified via Admin GraphQL `nodes(ids)`), and only that project's own MP4 export. Existing rule stays for other reels.
- Idempotency: new `shopify_product_media(workspace_id, project_id, export_stamp, product_id, media_id, status, error)` with a unique key; already-added products are skipped, failed ones retry individually.

## Phase 5 - Not on Shopify
- Same page, second tab: MP4 download (same free-extra rule, shared with Phase 4 so only one free export per invite) and an embed snippet from `/embed/reel/$id`, sized by format (aspect-ratio wrapper), copy-to-clipboard. Snippet builder lives in a pure helper `embed-snippet.ts`.
- Open question 3: the embed player serves published directory reels; the brand's private copy isn't public.

## Data changes (one migration)
- `brand_outreach`: `rights_confirmed_at timestamptz`, `rights_wording_version text`, `rights_confirmed_email text`.
- `projects`: `source_directory_reel_id uuid`, `source_outreach_id uuid` (unique where not null), `free_extra_export boolean default false`; a trigger blocks browser changes to these three.
- `export_usage`: `free_extra boolean default false`.
- New `shopify_product_media` with workspace RLS + grants.
- Replace `private.export_status`, `private.record_export`, `can_save_export` for the free-extra rule.

## AGENTS.md updates
- Root rule "Admin onboarding ... never provisions Shopify credentials, grants a plan, or publishes private reels" amended: staff onboarding still never does; a brand may, after approving its invite, copy the reel into its own workspace and connect its own store itself.
- `src/lib/shopify/AGENTS.md` product-video rule: add the copied-reel exception (own store's products, own export).
- `src/lib/stillframe/AGENTS.md`: one free-extra export per claimed reel, decided only in SQL.

## Tests
- Copy idempotency (second claim returns same project, no new frames/files).
- Free-extra export: not counted in `used`, no referral credit spent, no watermark, second export counts normally.
- Product acceptance: own-store product accepted, foreign product and other project's export rejected.
- Embed snippet: correct src and aspect per format.
- Approval stores confirmation time and wording version.

## Risks
- Media copy misses a reference (gotcha 3) -> broken photos in some sizes; copy scans the same fields as storage cleanup.
- Shopify scope: `write_products` already needed; existing linked stores with fewer scopes must reconnect.
- Wrong person claiming an invite link if forwarded -> email match check.
- One free export means edits after the first export cost an export; you asked for this, I agree.

## Questions for you
1. Must the signed-in account email match the invited email, or is the invite link enough?
2. Should the brand's copy get any plan access (e.g. a trial), or stay on Free apart from the free export?
3. Embed: should the snippet point at the public directory reel (always the editorial version) or should we make the brand's copy embeddable?
4. Final wording of the rights line.
