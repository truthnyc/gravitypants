# Results and Publish to Meta: remaining gaps

Almost everything in the earlier brief is already built: shared date ranges, Last synced and Refresh, URL filters, the four headline cards and More metrics, empty states, inline Pause/Resume and Budget, budget placement, reel links, the Activity panel, the Organic table, and the wizard's budget, video, countries, previews and placeholder warning.

Three small gaps remain.

## 1. Go live starts the ad from Results
In the "No spend yet" state, **Go live** opens the reel page today. Instead, it opens the existing Go live confirmation right on Results and starts the paused ad. Owners only, as now; others still see it greyed with the owner-only message. After it succeeds, the page refreshes and shows a "Your ad is live" banner, or the plain-language error if Meta refuses.

## 2. Show the picked video file
The wizard shows the picked size ("4:5 vertical") but not which file. Add the file's size and export date under it (for example "4:5 vertical · 1080×1350 · exported Dec 6"), so people with several exports can tell them apart. Keep **Change**.

## 3. Campaign end date stored consistently
Meta campaigns have no end date. Publishing still saves the ad set's end date on our own campaign record. Stop storing it there and keep the end date on the ad set only, so the stored data matches what Meta has. No Meta calls change.

## Technical details
- `MetaResults.tsx`: replace the `/app/reel/$key` link with the shared Go live dialog that calls `goLive` from `publish.functions.ts` (it already checks for owners server-side), then invalidate the report query.
- `videoLabel` in `publish.ts` gains resolution and export date from the export listing; test the ordering and label.
- `publish.server.ts:136`: drop `end_time` from the local campaign row; reporting already reads the campaign's `stop_time`.
- Run the Meta tests and add one for the label.
