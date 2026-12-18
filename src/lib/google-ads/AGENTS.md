# Google Ads
- Per-workspace `google_ads_connections` is service-only; the Google refresh token is AES-GCM encrypted with a key derived from GOOGLE_ADS_TOKEN_KEY and never reaches the browser, so one brand can never use another brand's sign-in.
- Sign-in is our own Google OAuth client (GOOGLE_ADS_CLIENT_ID/SECRET, `adwords` scope, offline access) because the platform's Google Ads connection is the builder's account only; the redirect is fixed at `https://gravitypants.com/api/public/google-ads/connect` with signed, workspace-bound state and an allowlisted return origin, so previews never break it.
- Only the workspace owner connects, picks the ad account or disconnects; owners and admins send; every member reads. Each server function checks this itself.
- Ad accounts offered are only those Google listed for that sign-in (`accounts`), with `login_customer_id` kept beside an account reached through a manager, so the browser cannot name an arbitrary account.
- The `google_ads_assets` row is the job (`state`, `attempts`, `run_after`): `sendToGoogleAds` uploads in the user's request with a resumable session read from private export storage by range, then processing is checked while the reel is open and by the existing per-minute Meta worker route, so no second frequent schedule exists. `upload_url` is excluded from the members' column grant.
- Unique `(workspace_id, customer_id, file_path)` plus the processing -> ready compare-and-set means a file is never uploaded twice and a send is recorded in `reel_channel_sends` exactly once.
- Videos go to the ad account's Google-managed channel as unlisted; nothing here creates campaigns or spends money.
- `friendlyGoogleAdsError` returns Google's wording only as `details`; every write is logged in `google_ads_action_log`.
