# Reel page: opens instantly, actions first

The reel page (opened from Brand home today) gets a fast header and action bar, a poster-first player and six tabs. Cards on the Reels page will open this page instead of jumping straight into the editor; "Edit" stays one click away.

## Header (shows first)
- Inline-editable title, status badges (Draft / Exported / On Aimanté / Meta status), and editable tag and collection chips.
- Previous / Next arrows that follow the exact list and filters you came from. The list settings travel in the address, so they still work after a refresh. The left and right arrow keys work when you're not typing in a field.
- Action bar:
  - **Download** menu: lists only the sizes that were exported (1:1, 4:5, 5:4, 9:16).
  - **Send** menu: Shopify and Klaviyo. If one isn't connected, its option is greyed out with "Connect in Channels".
  - **Publish to Meta**: opens the existing wizard.
- A "⋯" menu with Archive / Unarchive.

## Player
- Shows the 640px poster straight away. The video loads only when you press play.
- A size switcher under the player: 1:1 / 4:5 / 5:4 / 9:16.

## Tabs
Each tab loads only when opened, and the page remembers the last tab you used.
1. **Overview** (default): views in the last 7 days, where the reel has been sent, and a compact Meta ad row: name, status, daily budget, spend so far, and Go live / Pause (owner rules apply). "View ad" opens the Instagram Reels and Facebook feed previews in a side panel.
2. **Edit**: the photo and movement list. Only the visible rows are drawn, so reels with many photos stay smooth. It links into the full editor.
3. **Exports**: each file with its size, resolution, file size, date and the "kept 30 days" note, a Download button per file, and "Export again".
4. **Channels**: the Shopify product pages and Klaviyo sends for this reel.
5. **Meta ads**: every Meta ad that uses this reel, with status, budget, Pause / Resume, Budget & end date, and previews (reusing the Results controls).
6. **Results**: charts for this reel only, from the results we already sync, with "Last synced" and Refresh.

## Speed
- Opening the page makes one small request for the reel's summary and overview numbers. It never contacts Meta or any other outside service on load.
- Download links are created only when you click Download.
- Opening a reel from a card shows its header and poster right away, because the card already has them. I'll measure the time from clicking a card to the header and poster appearing, against the 0.5 second target.

## Placeholder check before export
On the export screen, the reel is checked before exporting for leftover template text such as "[Your headline]" or "[Your text]". If any is found, a warning lists the affected slides with **Fix** and **Export anyway**.

## Decisions I made
- **Website and Aimanté reels:** reels that weren't made in the editor (Aimanté and website reels shown on Brand home) keep a simpler version: player, Download, Exports and Results. Tags, collections, Edit and archiving only apply to your own reels.
- **Shopify and Klaviyo history:** those sends aren't recorded per reel yet. From now on each send will be saved, and the Channels tab and the Reels "Channel" filter will use those records. Earlier sends won't show.
- **"Channels" wording:** greyed-out options still point to the connection cards on Brand home.

## Technical details
- New `getReelSummary` server function, signed-in and checked against the workspace. It reads the reel's summary columns plus its Meta ad rows and 7-day stats from our synced tables, and signs only the poster.
- Separate lazy server functions per tab: frames, exports (listed from storage, no signing), channels, Meta ads (from the synced Meta ad records), and results.
- `signReelDownload` signs one file when Download is clicked.
- New `reel_channel_sends` table (workspace, project, channel, target, sent_at). It is written by the Klaviyo send and the Shopify product-page attach, and a trigger adds the channel to the reel's summary. Access is limited to workspace members.
- Neighbours come from the same `listReels` query and cursor as the Reels page, read from the `list` search parameter. The card's summary row primes the query cache so the header shows without waiting.
- Tab and last-tab state are saved in the address and in local storage; the Edit list uses the existing virtualizer.
- `placeholder-text.ts` is reused inside a new warning on the export screen.
- Tests: neighbour order with filters, placeholder detection on slide text, download size list built only from exported files.
