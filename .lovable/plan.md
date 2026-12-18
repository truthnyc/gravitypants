# Google Ads for brand customers: connection and asset sync

## What a brand customer gets

Each brand connects its own Google Ads account, the same way it connects Meta today. Nothing is shared between brands.

```text
Brand workspace (one per customer)
  Channels
    Shopify      connected store
    Klaviyo      connected account
    Meta         ad account, Page, Instagram
    Google Ads   ad account, YouTube channel        <- new
  Reel page
    Send to channels
      Send to Google Ads -> video lands in the brand's Google Ads asset library
  Results
    Reels | Meta ads | Google Ads                   <- new tab (step 4)
```

Who can do what, matching the Meta rules:

- Owner: connect, disconnect, choose the ad account and YouTube channel.
- Owners and admins: send reels to Google Ads.
- Every member: see what was sent and its status.
- Team plan: one Google Ads connection per workspace, shared by the team.

## Build order

### Step 1: Google access (before any code)

Google must approve Gravity Pants to work with customers' ad accounts. This is the long pole, like Meta App Review and the Shopify review.

1. Create a Google Cloud project for Gravity Pants and switch on the Google Ads API. That gives test-account access only.
2. Apply for access to real accounts on the Google Ads API Overview page. The first level is approved quickly but allows about 2,880 operations a day across all customers; apply for the next level once brands are using it.
3. Set up the Google sign-in consent screen with the Google Ads permission and submit it for Google's verification (needs the privacy policy, a demo video and the gravitypants.com domain verified).
4. Add the Google client ID and secret, plus a new encryption key, to the project's secrets.

Until step 3 is approved, only test users you list by hand (up to 100) can connect, with an "unverified app" warning.

### Step 2: Connect

- Google Ads card on Channels with Connect, status and Disconnect.
- Google sign-in returns to one fixed address on gravitypants.com (same fix as Shopify, so previews never break it).
- After sign-in, the owner picks one ad account from those they can reach, including accounts under a manager account, then picks the YouTube channel linked to it, or "Let Google host the video".
- "Needs reconnecting" state when Google rejects the saved sign-in.

### Step 3: Send reels (asset sync)

- "Send to Google Ads" on the reel page and in the Reels bulk bar, beside Shopify, Klaviyo and Meta.
- Sizes offered: 9:16 (Shorts), 16:9 (in-stream), 1:1 and 4:5 (feeds). MP4 only; GIFs are not offered.
- Google takes the video through YouTube: upload, wait for processing, then save it as a reusable video asset in the brand's account. The reel page shows Uploading, Processing, Ready or Failed, with Retry.
- A reel already sent is not uploaded twice; sending again after a new export replaces the status with the new file.
- Nothing is created that spends money. The brand uses the video in its own campaigns inside Google Ads.

### Step 4: Results (after sync is live)

- "Google Ads" tab on Results: views, clicks, cost, conversions and view rate per reel, using the shared date range picker.
- Nightly refresh plus "Refresh now".

### Step 5: Later, separate decisions

- Create a Demand Gen or Performance Max campaign from a reel (paused, owner approval, daily budget cap, like Publish to Meta).
- Pause, resume and budget changes from Results.
- Conversion tracking help for the brand's own site.

## Technical details

- No ready-made per-customer Google Ads connection exists on the platform (checked: the available per-user connectors include Search Console, Drive and Gmail, not Google Ads; the project-level Google Ads connection is your own account only). So this follows the Meta pattern: our own Google OAuth app with the `adwords` scope and offline access.
- New folder `src/lib/google-ads` mirroring `src/lib/meta`: `google.server.ts` (OAuth, token refresh, REST calls with `login-customer-id` when reached through a manager), `google.functions.ts` (connect, pick account, disconnect), `sync.server.ts` (jobs), `errors.ts` (plain wording, raw text under Details), `permissions.ts` reuse.
- Tables, all with `workspace_id` and RLS via `is_workspace_member()`:
  - `google_ads_connections`: service-only, AES-GCM encrypted refresh token, customer id, manager id, currency, time zone, YouTube channel id, status.
  - `google_ads_assets`: reel, export file, format, upload resource name, YouTube video id, asset resource name, state, error.
  - `google_ads_jobs` with a `claim_google_ads_jobs` SKIP LOCKED function and the existing per-minute worker pattern; steps upload -> poll -> create asset, resumable.
  - `google_ads_action_log` for every write.
- Upload path: `YouTubeVideoUploadService.CreateYouTubeVideoUpload` -> poll `you_tube_video_upload` until `PROCESSED` -> `AssetService` `YoutubeVideoAsset`. Source: https://developers.google.com/google-ads/api/docs/assets/upload-videos?utm_source=lovable
- Access levels: https://developers.google.com/google-ads/api/docs/api-policy/access-levels?utm_source=lovable
- OAuth callback at `/api/public/google-ads/connect` with signed, workspace-bound state (10 minutes) and an origin allowlist.
- Each send also writes a `reel_channel_sends` row so the reel page status stays consistent with Shopify and Meta.
- Large files: uploads stream from private export storage through a server route; confirm the hosting size and time limits against the largest MP4 before building, and fall back to a resumable upload in chunks if needed.
- Tests: OAuth state, account picking through a manager, job step resume, duplicate-send guard, error wording.
- Budget of API operations is shared across all brands at the first access level, so polling uses backoff and results sync is nightly.

## Not confirmed yet

- How long Google's consent-screen verification takes for the Google Ads permission.
- Whether uploads to a brand's own YouTube channel need an extra permission beyond Google Ads; if they do, phase 1 uses Google-hosted videos only.

## Optional ideas, prepared

Each is small enough to add once Step 3 is live. None is built unless you say so.

### A. Product link travels with the video

- When a reel has been sent to a Shopify product page, "Send to Google Ads" shows that product's address as the suggested landing page, editable before sending.
- The address is saved with the asset and shown on the reel page, with a Copy button, so the brand pastes it as the final URL in Google Ads. Step 5 campaign creation would use it automatically.
- Reels with no Shopify send get an empty field; the brand can type any address on its own website.
- Technical: the Shopify send record's label today holds only the shop and a product count (`shopifySendTarget`), so the first step is to check whether the send also stores which products, and save their addresses at send time if not. Store `final_url` on `google_ads_assets`; no new Shopify permission.

### B. Search Console per brand (organic search)

- A "Google Search" card on Channels. The brand signs in with Google and picks its website.
- Results gains a "Search" tab: clicks, impressions, average position and top searches for the brand's site, and for pages that carry a reel when the address is known (from A or the Shopify product page).
- Read-only: nothing is changed in the brand's Search Console.
- Technical: a ready-made per-customer Search Console connection exists on the platform, so this needs no Google review of our own and can ship before Google approves Step 1. Workspace-scoped like the other channels; owner connects, members view.

### C. One Google sign-in for both

- If a brand connects Google Ads and Google Search with the same Google account, show them as one "Google" group on Channels with two rows, each connected and disconnected separately.

### D. Titles and descriptions for search

- On "Send to Google Ads", suggest a video title and description from the reel's headline, brand and product (paid plans only, like the other AI suggestions). The brand edits or accepts before sending.
- The same text feeds the existing video search details on public watch pages, so it is written once.

Suggested order after Step 3: B (no approval wait), A, D, C.
