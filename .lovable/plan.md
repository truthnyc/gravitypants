# Shared foundations + fast Reels page

Two briefs in one plan: first the shared building blocks, then the Reels page that uses them. Your current "Your Ads" page becomes **Reels** at `/app/reels`. Old links keep working.

## Part 1 — Shared foundations

1. **Status badge.** One badge with fixed colours, used everywhere:
   - Grey: Draft, Paused, Not connected, Archived
   - Amber: In review, Processing, Needs attention
   - Green: Active, Connected, Exported, On Aimanté
   - Red: Rejected, Error

   It replaces the ad-hoc labels on reels, Brand home channel cards and Meta ads. The current Meta badge becomes a thin wrapper around it.
2. **Permission messaging.** Controls stay visible but greyed out, with the tooltip "Only workspace owners can do this". This covers Go live, Resume, raising budgets, end dates and similar. The wording comes from one shared place so the tooltips and the server's replies match.
3. **Plain-language errors.** One helper for Meta, Shopify, Klaviyo and other connections. Each error gets a short message and a next step, for example "Meta couldn't save this change. Try again, or reconnect Meta in Channels." Meta's raw text only goes to the logs and an expandable "Details" line. It is never the main message.
4. **Reel summary fields.** The new fields go on the ads table, which is what your own reels are stored in:
   - title, thumbnails, length, formats
   - exported / on Aimanté flags, channels sent to
   - Meta ad status, 7-day views, 28-day ROAS
   - tags, collections, archived date, last edited

   The database keeps them up to date when an export is saved, a reel goes on Aimanté, it is sent to Shopify or Klaviyo, Meta status syncs, or the nightly stats run. Existing reels are filled in once.
5. **Thumbnails.** When an export finishes, the export screen, which already draws every frame, saves two WebP posters (640px and 320px wide) from the first photo that has text and motion. They go into a new thumbnails store with year-long caching. **The one choice left (see below):** public links versus private ones.
6. **Indexes** for newest, recently edited, archived, tag search and fast title search.
7. **Test data.** A staff-only script creates 1,000 varied test reels with thumbnails in a dedicated test workspace, and can remove them again.

## Part 2 — Reels page

- **Header:** "Reels", then "New reel from photos" and "Start from a template". The large drop zone shows only when there are fewer than 3 reels. Otherwise you can drop photos anywhere on the page.
- **Tabs:** "All reels" and "Exports". Exports is the existing Previous Exports list.
- **Search and filters:**
  - Search covers title, tags and collection name.
  - Chips filter by Status, Format, Channel, Date (This month / Last 90 days / Custom) and Tags.
  - "Show archived" is off by default.
  - Sort by Newest, Recently edited, Most viewed (7 days) or Best ROAS (28 days).
- **Views:** a grid / list switch, remembered per person.
- **Collections:** a left sidebar with counts, which folds away on phones. You can create, rename, delete, add and remove.
- **Saved views:** a named search + filters + sort, shown as pinned chips.
- **Cards:**
  - 320px thumbnail, title, "17s · 1:1, 4:5, 5:4", status badges, last edited.
  - On desktop, resting on a card for 400ms plays a muted low-quality 4:5 preview. Videos never load otherwise.
  - List rows add channels sent to, 7-day views and a checkbox.
- **Bulk bar:** Add to collection, Add tag, Send to Shopify, Download, Archive, Unarchive. There is no delete.
- **Speed:**
  - 40 reels per request, continuing from the last one rather than counting from the start.
  - Infinite scroll with a "Load more" button as a fallback.
  - Only visible rows are drawn.
  - The total is shown as an estimate ("About 540 reels").
  - Skeleton cards while loading; search waits 250ms after you stop typing.
  - Reel details start loading after 150ms on a card.
  - Everything is in the address, so Back and shared links restore the view, and returning from a reel keeps your scroll position.
- **Targets, checked with the 1,000-reel test data:** first useful view under 1 second, under 1.5 MB on first load, smooth scrolling to the end. I'll report the measured numbers.

## Decisions I made (tell me if any are wrong)

- **Thumbnails, still open:** I'll make them public once the reel is published. Drafts use private links that last 7 days and are prepared in batches with the list. Say if you'd rather have all thumbnails public.
- **Collections:** they don't exist yet, so I'm adding them as new. Each one belongs to a workspace and is visible to its members.
- **Channels:** there's no Channels page, so "Channels" in messages links to the connection cards on Brand home.
- **Archive and Trash:** archiving is separate from Trash. Archived reels are only hidden from the list.
- **Directory and website reels:** reels on Aimanté that weren't made in the editor still appear on Brand home, but they aren't added to this list.

## Technical details

- New ad fields are added as optional or with defaults, so the live app keeps working. Triggers on ads, frames, exports, directory reels, Meta objects and nightly insights keep them current.
- New tables: collections, collection members, saved views. Each is workspace-scoped and checks workspace membership.
- The list is one server function that reads only the summary fields on ads. Paging continues from the last reel's sort value and id. The total comes from a cached row estimate.
- Text search uses trigram matching; tags use an array index.
- Thumbnails get their own storage bucket and access rules, with a one-year cache.
- Drawing only visible rows uses a small, widely used library; no other new UI library.
- Tests: badge colour mapping, error helper output, paging order, filter-to-address round trip.
