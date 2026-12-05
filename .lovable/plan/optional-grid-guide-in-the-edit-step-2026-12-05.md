# Optional grid guide in the Edit step

## What you get
- A new **Grid** button beside "Safe zones" in the Edit step's top bar, shown for every size (9:16, 4:5, 1:1, 5:4, 16:9).
- Off by default. When on, thin light lines split the preview into thirds (rule of thirds), plus a faint centre cross, to help line up the photo, headline and logo.
- Works together with Safe zones (both can be on).
- Guide only: never appears in exports, thumbnails, shared or embedded reels.
- Your choice is remembered on this device, so it stays on for your next ad if you leave it on.

## Technical details
- `Editor.tsx`: add `grid` state (read/write `localStorage` key `gp-editor-grid` inside `useEffect` to avoid hydration mismatch); add toggle button using the same styling as the Safe zones button (`aria-pressed`, label "Grid").
- Extend the existing `Stage` `overlay` prop to combine safe-zone layers and a new `GridGuide` (pointer-events-none, 1px lines at 33.33%/66.67% using `bg-background/60` with a subtle `shadow` for contrast on light photos; centre cross in `bg-background/40`). No change to `renderAt`, so preview/export parity is untouched.
- Phone layout: same toggle in the compact top bar.
