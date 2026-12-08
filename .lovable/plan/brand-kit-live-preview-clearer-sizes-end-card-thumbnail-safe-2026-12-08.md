# Brand Kit: live preview, clearer sizes, end card thumbnail, safe saving

All current settings and saved data stay as they are. Only the page around them changes.

## 1. Live logo preview
- Beside "Default logo placement" there will be a sample frame in the size you are working on. Clicking any of the five dot grids makes that size the one shown.
- The frame uses your newest reel's poster. If there isn't one, it shows a neutral sample photo.
- Your default kit's logo is drawn at the chosen corner and size. It picks the light or dark version of the logo the same way ads do, and falls back to a "Logo" outline if no logo has been uploaded.
- It updates the moment you click a dot or move the size slider, before anything saves.

## 2. Size labels
Each grid gets a two-line label:
- 1:1 Feed
- 4:5 Feed
- 9:16 Reels & Stories
- 16:9 YouTube
- 5:4 Landscape

4:5 and 9:16 also get a small "Best for Meta ads" tag.

## 3. End card thumbnail
Next to the toggle there is a small 4:5 thumbnail of the closing frame: your logo, with the call-to-action text underneath. It shows the text as you type. When the end card is off, the thumbnail is faded and reads "Off".

## 4. Saving you can trust
- Every change still saves on its own, and the existing small "Saved" message stays.
- Changes still waiting to save now save straight away when you leave the page: the size slider during its short pause, and call-to-action text you are still typing.
- If a save fails, a bar stays on screen with **Try again**, and leaving the page asks first ("You have unsaved changes. Leave anyway?"). This also covers closing the tab.

## Technical details
- `LogoPreview` component in `brand.tsx`:
  - Draws CSS boxes using the 9-anchor positions and `logo_size_pct` of the frame width, so it matches the editor's placement rule.
  - Gets the poster from the Reels summary, using the newest reel's thumbnail, signed once.
  - Gets the logo from `useBrandKits`'s default kit through `getMediaUrl`.
- Selected size is local state, defaulting to 4:5.
- A pending-changes counter covers the slider debounce, CTA edits and failed saves. Unmount and blur flush pending changes immediately.
- TanStack `useBlocker` (with `enableBeforeUnload`) confirms leaving only when a failed save remains.
- Size labels come from a small `FORMAT_USE` map; tests check the labels and the Meta flags.
