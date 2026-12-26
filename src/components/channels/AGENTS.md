# Channels
- `/app/channels` is connections only; channel entry links and OAuth default returns target it. Reel sending lives on reel pages (`SendToChannels`) and the Reels bulk bar, which read export storage only when a send action opens.
- Brand (staff/Aimanté) reels stay outside keyset-paged `listReels`, shown as a separate Reels section from `getBrandHome`, so own-reel paging and counts stay simple.
- Signed-in navigation and legacy URL mapping live in `src/lib/app-navigation.ts`; both menus reuse them to keep section order and nested active states consistent. Results tab preference is user-keyed and explicit URL tabs win.
- `/app/channels` is a grouped list: each channel renders one `ChannelRow` plus its `ChannelPanel` (Manage) and reads its own status from `lib/channels/queries.ts`; row wording/counts live in `lib/channels/status.ts`. Keep status reads independent so one slow or failed channel never hides the others.
