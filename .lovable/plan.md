# Google Ads connection: finish it to the full brief

## Where it stands today

Checked in the code and database just now. Already built and working:

- Google Ads card on Channels, Team plan only, same access check as the other channels.
- Google sign-in asking only for Google Ads access plus openid and email; offline access; fixed return address.
- Ad account picker after sign-in, including accounts reached through a manager, showing name and ID.
- Refresh token encrypted with AES-256-GCM, never sent to the browser; developer token, client ID and secret in server settings only.
- Send to Google Ads from a reel and in bulk from Reels: uploads MP4s (9:16, 1:1, 16:9, 4:5) as unlisted and creates the video assets.
- A change log of every write, and a Google Ads tab on Results that reads live from Google.

Two answers you asked for before going further:

- Unlisted uploads: yes, Google allows it. Unlisted is the default and the only option on the channel Google manages for an ad account; on your own channel it can be unlisted or public. We always use unlisted.
- Choosing a YouTube channel: Google lets us name the destination channel on upload, but I found no way to list a customer's channels with Google Ads access alone. Listing them would need an extra YouTube permission, which your rule ("request nothing else") excludes. So the customer picks between "The channel Google manages for this ad account" (default) and "My own YouTube channel", where they paste the channel ID or channel link. Google rejects the first upload if they do not own it, and we show that in plain words.

## What gets added

1. Notice before Google. "Connect Google Ads" opens a dialog with your exact text and a link to /privacy#google-ads. Only "Continue to Google" proceeds; closing it cancels.
2. Channel choice, next to the ad account picker, as described above. Owner only.
3. Card wording: "Google Ads — Send reels to YouTube, Shorts, Discover and Gmail as paused Demand Gen ads, and see results here."
4. Create a paused ad. After a reel's videos are ready, "Create paused ad" opens a form:
   - Videos: 9:16, plus 1:1 and 16:9 when they exist.
   - Headline, description, business name, logo and final link, each prefilled and editable.
   - Daily budget (required, in the ad account's currency), country and language.
   - Creates budget, Demand Gen campaign, ad group and video ad in one request, all PAUSED. Owners and admins.
5. Turn on. The ad row shows "Paused" with a "Turn on" button. It opens a confirmation showing the daily budget; confirming turns the campaign on. Owner only. "Change budget" is the only other place a budget changes. A "Pause" button too.
6. Results. Daily numbers (impressions, views, clicks, conversions, cost, currency) for the campaigns we created are saved once a day and on a "Refresh" press, and shown in Results → Google Ads beside Meta.
7. Disconnect. A proper dialog replaces the browser prompt and says videos on YouTube and ads in Google Ads stay in the customer's own accounts. It revokes access at Google and deletes the saved sign-in and account details at once; the sent-video list, ad records, daily numbers and change log are deleted 30 days later.
8. Access removed at Google. When Google answers "invalid_grant", the connection is marked disconnected and the same deletion runs. Today it only asks the customer to reconnect.
9. Four events: google_ads_connected, google_ads_reel_sent, google_ads_ad_created, google_ads_disconnected.

This also makes the deletion promises on the privacy page true.

## Assumptions to confirm

- Prefill sources. Brand kits hold a logo, colours, fonts and voice, but no headline, description or link. So: headline from the reel's own headline, description from its subline, business name from the brand kit name, logo from the brand kit, link from the reel's product link. All editable.
- Logo. Google requires a square logo of at least 128 px; a wide logo is padded to a square, not cropped.
- Bidding. New ads use "Maximise clicks", the one option that needs no conversion tracking in the customer's account.
- Minimum budget. Google sets its own floor per currency; we pass Google's message on in plain words rather than guess a number.
- 4:5 videos keep uploading as today but are not used in the Demand Gen ad.
- The "Sent to Google Ads" line on a reel stays after deletion, without the ad account name.
- Reconnecting within the 30 days does not rescue the old data; it is still deleted on schedule.
- Kept as is: bulk send, the existing live Results reading (used for "Refresh").

## Risk to know about

While your Google sign-in app is in "Testing" status, Google expires every sign-in after 7 days and answers "invalid_grant". With rule 8, test connections will disconnect themselves weekly until the app is published at Google. That is expected in testing.

## Test account

Checks will run against a Google Ads test account, so I need one connected in the preview: sign in as the workspace owner and connect a test account from Channels. The account connected now ("Gravity Pants") is a real one; I will not create anything in it. Everything is created paused either way.

## Build order

1. Database changes.
2. Notice dialog, channel choice, card wording, disconnect dialog.
3. Deletion schedule and the invalid_grant rule.
4. Paused ad form and creation.
5. Turn on, pause, change budget.
6. Daily numbers and the Results view.
7. Events, tests, signed-in check in the preview, then the test-account run.

## Technical details

### Database changes (all additive)

- `google_ads_connections`: add `youtube_channel_id text` (null = Google-managed channel).
- `google_ads_assets`: add `youtube_channel_id text`.
- `google_ads_action_log`: add `campaign_id uuid` (nullable).
- New `google_ads_campaigns`: workspace_id, project_id, customer_id, campaign/budget/ad group/ad resource names, name, status, daily_budget_micros, currency, headline, description, business_name, final_url, country, language, created_by, turned_on_by, turned_on_at. Members read; only the server writes.
- New `google_ads_daily_metrics`: workspace_id, campaign_id, day, impressions, views, clicks, conversions, cost_micros, currency; unique (campaign_id, day). Members read; only the server writes.
- New `google_ads_purges`: workspace_id, customer_id, reason (disconnect | revoked), disconnected_at, purge_after, done_at. Server only. Needed because the connection row is deleted at once.
- RLS via `is_workspace_member()` on every new table, with explicit grants.

### Files

New:
- `src/lib/google-ads/campaign.ts` (form schema, micros conversion, operations builder with temporary IDs, status labels)
- `src/lib/google-ads/campaign.server.ts` (single mutate request, logo image asset, status and budget updates)
- `src/lib/google-ads/campaign.functions.ts` (`createGoogleAd`, `turnOnGoogleAd`, `pauseGoogleAd`, `setGoogleAdBudget`, `listReelGoogleAds`)
- `src/lib/google-ads/purge.server.ts` (`scheduleGooglePurge`, `runGooglePurges`, `disconnectWorkspace`)
- `src/lib/google-ads/metrics.server.ts` (daily pull and upsert)
- `src/components/channels/GoogleAdsNotice.tsx`, `GoogleAdsDisconnect.tsx`, `GoogleAdsAdForm.tsx`, `GoogleAdsAdRow.tsx`
- `tests/google-ads/campaign.test.ts`, `purge.test.ts`, `metrics.test.ts`

Changed:
- `src/lib/google-ads/google-ads.ts` (channel ID parsing, `include_granted_scopes` off), `google-ads.server.ts` (`channel_id` on upload), `google-ads.functions.ts` (channel save, disconnect via the shared routine), `sync.server.ts` (invalid_grant), `errors.ts`, `reporting.*`
- `src/components/channels/GoogleAdsCard.tsx`, `GoogleAdsSend.tsx`, `GoogleResults.tsx`
- `src/routes/api/public/jobs/meta-nightly.ts` (daily numbers and due deletions; first step is confirming this job runs daily, so no new schedule is added)
- `src/lib/google-ads/AGENTS.md`, event registration, project memory

### Rules kept

- Each server function checks role and Team access itself; turn on and budget are owner only.
- Campaign is created with `status: PAUSED`, `advertising_channel_type: DEMAND_GEN`, a non-shared daily budget and the EU political advertising declaration set to "no". A test asserts every create operation is paused.
- Tokens and upload addresses never appear in logs or the change log.

## Optional ideas

- A weekly reminder to customers whose ads have stayed paused for 7 days.
- A maximum daily budget per workspace, as Meta has.
