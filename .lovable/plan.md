# Channels page: one pattern for Shopify, Klaviyo and Meta Ads

The connection cards and the reel sending list now live on Brand home (/app/brand-home); there is no /app/channels page yet. This plan creates **/app/channels**, moves the cards and the send list there, and points the existing "Channels" mentions (Brand Kit hint, Publish to Meta budget hint, reel page "Connect in Channels", Results) at it. Brand home keeps its reels and gets a short "Manage channels" link. All connect, picker, budget, Reconnect and Disconnect behaviour stays as it is.

## Page layout
1. **Result banner at the top.** The `?meta=connected|cancelled|error|missing_permissions` messages, plus the existing Shopify `?shopify=` ones, show as a banner you can dismiss. Each banner gives the reason, the step and **Try again**. It replaces the toast and the error box inside the card.
2. **Three cards with the same layout.** Logo, name, status badge, one line on what the channel does, and one main button.
   - **Shopify**: "Show reels on your product pages." Shows **Connect** when not connected, which opens a small dialog asking for the store address and then uses the same Shopify sign-in as today. Shows **Manage** when connected, which shows the store address and Disconnect.
   - **Klaviyo**: "Send reels as GIFs to your emails." **Connect** opens the existing API key dialog. **Manage** shows Disconnect.
   - **Meta Ads**: "Publish reels as Instagram and Facebook ads." Shows **Connect Meta Ads** when not connected and **Edit** when connected.
3. **Meta summary when connected.** The card stays collapsed and shows one line: "Connected to {business} · Ad account {name} ({currency}) · Page {name} · @{instagram} · Pixel {name or none} · Max ${cap}/day". **Edit** opens the current pickers and the budget field (owner-only rules unchanged), with Reconnect and Disconnect next to it. The "Connected as Gravity Pants Ads System User" line goes away.
4. **Needs attention.** These states show the amber badge plus one fix button:

   | Problem | Fix button |
   |---|---|
   | Sign-in expired | Reconnect |
   | Missing permission | Reconnect and allow access |
   | No pixel chosen or available | Choose a pixel, which opens Edit |
   | No ad account or Page chosen | Finish setup, which opens Edit |

## Send reels list
- Heading "Send reels" with a search box. It shows 20 reels at a time, newest first, with "Load more". It reuses the Reels library's summary list, so it stays fast.
- Each row shows the thumbnail, the title, and readable size labels instead of file names: "9:16 vertical", "4:5 vertical", "1:1 square", "5:4 landscape", "16:9 widescreen".
- Send buttons appear only for connected channels:
  - **Shopify**: opens the existing product picker.
  - **Klaviyo**: sends the GIF.
  - **Meta**: opens Publish to Meta on the reel page.
- The buttons fetch the reel's export files only when clicked.
- With no channel connected, the list shows one hint: "Connect a channel above to send reels."
- Website and Aimanté reels that weren't made in the editor stay on Brand home as they are now.

## Technical details
- New route `src/routes/_authenticated/app/channels.tsx` with its own head, and new components in `src/components/channels/`: `ChannelCard`, `ResultBanner`, `ShopifyConnectDialog` and `SendReelsList`.
- `MetaCard` is split into `MetaSummary` and `MetaEditor`; the existing save, pick and connect logic is unchanged.
- **Business name.** New nullable column `meta_connections.client_business_name`, filled by the existing health check (`GET /{client_business_id}?fields=name`) and at the callback. Until it is filled, the card shows the ad account's business name, then "your Meta business". `getMetaStatus` also returns the problems listed above.
- `src/lib/channels/labels.ts` provides `formatLabel()` and `channelIssues()`, with tests for every size label and each problem-to-fix mapping.
- The send list reuses `listReels` with `exported` filtering and a page size of 20. Sending reuses `ownExportMp4s`, the GIF listing and the existing Shopify and Klaviyo send functions.
- Navigation gets a "Channels" link, and all links listed above are updated.
