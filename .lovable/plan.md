# One source of truth for reel words

## What the data shows today (ad d561ba49…)
Main size is 9:16 (first in the reel's sizes). Each frame keeps words in three places:

| Frame | Base headline | 9:16 headline / subline | 1:1 headline |
|---|---|---|---|
| 1 | "[Your headline]" | "bag" / "fhjfh…" | "Your day, a little bluer" |
| 2 | none | "" | "Carry a little sunshine" |

So the main size shows typed text, 1:1 shows draft text, and the base shows a placeholder or nothing. Readers that use only the base (assistant tools, some summaries) disagree with the editor.

## Why "Use this draft" left the base empty — unconfirmed
`applyDraftToDoc` does write base text, and the 1:1 words look like draft output, but the 9:16 words don't, and the base was saved again at 20:00. I haven't confirmed which of these happened: autosave writing an older copy of the reel after the draft, the words coming from Suggest on 1:1 rather than a draft, or the draft being skipped for that size. **Step 1 reproduces it** on a copy of this reel (signed-in test user, real draft, reload, then read the stored rows) and the cause is reported before the fix lands. If the cause is an older copy being saved, that gets fixed in step 6.

## How words are stored (needs your OK)
- **Rule:** the base `headline.text` / `subline.text` is always the main size's words.
- Each other size either **shares** the main words (it stores no `text` of its own) or **has its own words** (it stores `text`, like 1:1 on frame 1 today).
- An empty string is a real value ("no text"). Placeholders are never stored.
- Styling per size (font, size, position, colour) stays as it is.

### Shared writer: `setFrameText(frame, mainFormat, editedFormat, el, text)`
- Editing the main size: sets the base and the main size's text, and leaves sizes that share the words alone, so they follow.
- Editing another size: if that size shares the main words, it gets its own words (today's per-size behaviour stays).
- Used by: typing, Suggest, Draft this reel, product-link drafts, Shopify reel build, and the assistant update tool (which edits the main size).

### Shared reader: `frameText(frame, format)`
Effective words for a size: that size's own text, otherwise the base. Placeholders count as empty. Used by: the assistant list tool (main size, plus a per-size list when they differ), reel page, placeholder check, Share, Shopify, exports/`renderAt`, thumbnails and reel summaries.

## Steps
1. Reproduce the draft case above and report the cause.
2. Add `frame-text.ts` (writer + reader + `isPlaceholderText` use) and switch every writer and reader named above to it. `patchTextForFormat` keeps style only; it no longer handles text.
3. New frames: `framePayloadFromPhoto` stores empty text. The editor shows "Your headline" only as greyed hint text in the empty text box, never on the canvas, previews, thumbnails or exports. Staff templates keep working: template placeholders become empty text plus a hint, and the placeholder check keeps its template exception for older templates.
4. Database repair (one migration, data only):
   - Base text := the main size's effective text, for every frame.
   - A size whose own text equals the base text drops its own `text` (it now shares).
   - Stored "[Your headline]"/"[Your text]" are removed where they aren't what's shown. Where a placeholder *is* what shows, it's left alone so nothing currently showing or exporting changes, and the existing export block still catches it.
   - A dry-run count before it runs, and a check afterwards that every frame's effective text per size is unchanged.
5. Draft this reel: the model must return a headline and a subline for every photo. Fit repair goes: short headline, then a shorter subline (a new `subline_short` from the model, then trimmed at a word), then dropping the subline. The draft card lists "Photo 3, 5: subline removed to fit". Both lines go through `setFrameText`.
6. Save status: "Saved" only after the write is confirmed; a failed write shows "Not saved" with Retry and an error message. Fix autosave writing an older copy if step 1 shows that.

## Tests
- Writer: typing at main size, at another size, Suggest, draft (both lines), product-link draft, assistant update tool, Shopify build.
- Reader: per-size words, shared words, placeholder as empty; assistant list tool, placeholder check, Share, export/thumbnail summary.
- Repair: this reel's shape before/after shows identical words per size; placeholders cleared only when hidden.
- Draft: every frame has both lines; subline shortened before dropped; dropped photos listed.
- Save status: failed write never shows "Saved".
- End-to-end in the signed-in app: new draft → editor, previews, reload, an export and `list_ad_copy` all show the same words.

## Not doing
No publish. No changes to fonts, positions or other per-size styling.
