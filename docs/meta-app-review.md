# Meta App Review — current connection flow

Use this checklist for the first review of the working Brand Home connection and asset pickers. Do not claim ad publishing, campaign metrics or engagement monitoring in this submission.

## Canonical Meta dashboard URLs

Paste these exactly, without `utm_source` or any other tracking parameters:

- Privacy Policy: `https://gravitypants.com/privacy`
- Terms of Service: `https://gravitypants.com/terms`
- Brand Home: `https://gravitypants.com/app/brand-home`
- Valid OAuth Redirect URI: `https://gravitypants.com/api/public/meta/callback`
- Deauthorize Callback URL: `https://gravitypants.com/api/public/meta/deauthorize`
- Data Deletion Request URL: `https://gravitypants.com/api/public/meta/deletion`
- Data Deletion Status: `https://gravitypants.com/meta-deletion-status` (the callback adds the confirmation code).

The deletion callback returns JSON containing a `url` and `confirmation_code`. The URL opens a public status page where the code can be checked; no Facebook profile or workspace details are shown.

## Permission set for this submission

The Facebook Login for Business configuration identified by `META_CONFIG_ID` and the App Review submission must request exactly the same permissions:

| Permission | Ready-to-paste justification | What the screencast must show |
| --- | --- | --- |
| `ads_read` | Gravity Pants reads only the ad accounts that a brand explicitly shares during Facebook Login for Business. The app uses each account's name, currency and status to populate the Ad account selector on Brand Home so the brand can save the account it intends to use. This submission does not claim campaign performance reporting. | Connect, then show the real shared ad accounts appearing in the Ad account selector. Save and reload the selection. |
| `business_management` | Gravity Pants uses the business integration system user to access business-owned assets that the brand explicitly shares during Facebook Login for Business. The app stores the shared asset list and saved choices needed for the Brand Home asset selectors, with the access token encrypted. It does not provide business management or editing tools. | Show the selected business portfolio in the Meta dialog and the resulting shared business assets in Brand Home. |
| `pages_show_list` | Gravity Pants reads the Facebook Pages the brand explicitly shares so the brand can choose the Page identity for its future ads. Only the Page ID and name are shown in the Facebook Page selector on Brand Home. | Show the real shared Pages in the selector, save a Page and reload Brand Home. |
| `instagram_basic` | Gravity Pants reads the Page-linked Instagram professional account ID and username from each shared Facebook Page. This populates the Instagram account selector so a brand can save the Instagram identity associated with its chosen Page. The app does not read organic posts, comments or messages and does not publish organic Instagram content. | Show a Page-linked Instagram account appearing in the selector and save the choice. |

Do not request these until their features are built and visible:

- `ads_management`: requires a working demonstration of creating a campaign, ad set and video creative, with the resulting objects visible in Ads Manager.
- `pages_read_engagement`: requires Page metadata or engagement data in Gravity Pants that actually depends on this permission. The current Page name selector does not justify it.

If the existing Login Configuration still includes either omitted permission, change it or create a configuration with the exact four-permission set above. Update `META_CONFIG_ID` if a new configuration is created. Request the separate Ads Management Standard Access feature when ad-management functionality is submitted, rather than implying that permission approval alone provides it.

## Development-mode test and screencast

Business verification does not enable Development-mode testing by itself. The Facebook account used for the test must have an admin, developer or tester role on the Meta app.

Use one test business throughout Login, recording and submission. Prefer a test business other than TRUTH NYC. If reviewers cannot access it, add repeatable test-user instructions and credentials through Meta's designated review instructions field; never put credentials in this document or in app code.

Record this sequence without cuts that hide the permission or asset steps:

1. Open `https://gravitypants.com/app/brand-home` while signed in to the test brand's Gravity Pants workspace. Show the Meta Ads card.
2. Choose **Connect Meta Ads**. Show the Gravity Pants app name, the test business and the exact four permissions in the Meta dialog.
3. Select that test business's ad account, Facebook Page and Page-linked Instagram professional account. Complete Login.
4. Show the return to Brand Home with the connected status. Open each selector so the real shared ad account, Page and Instagram account are visible.
5. Save the selections and reload Brand Home to show that the same choices remain saved.
6. In the review notes, map each visible selector to its permission using the table above. Do not show or mention campaign publishing, metrics or engagement monitoring as working features.

For the compliance check, separately demonstrate the Privacy Policy, Terms and deletion status page. A valid deletion callback response includes a working status URL and confirmation code; an empty HTTP 200 response is not sufficient.

## After approval

Keep the app in Development mode while testing with app-role users. After the requested permissions are approved, switch the app to Live in the Meta App Dashboard's Publish section, then repeat the connection flow with a separate outside test brand before inviting customers.
