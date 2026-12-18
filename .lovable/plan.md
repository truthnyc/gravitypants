# Prompt 1: one StudioShell for all five reel steps

A re-layout only. No feature, setting, data, autosave, undo/redo, renderer, export, AI suggestion, "Draft this reel", Brand kit or export-count behaviour changes.

## Where things stand today

A `StudioShell` already exists and Format, Photos, Export, Share and the New reel screen use it. Edit does not: it has its own copies of the top bar, canvas and timeline. The shell also differs from this brief in size and colour (see "What changes").

## What each step has today (nothing below is removed)

**All steps, top bar:** app mark, "‹ Reels", reel name (click to rename), "✓ Saved / Saving… / Not saved", step bar (green tick on done steps, blue current step, every step a link), Help, the ⋯ menu ("Exports · See the list", "Use again with new photos", "Make global template" for staff), one primary button. The only back link is "‹ Reels"; no "‹ Back / ‹ Format / ‹ Export" buttons remain on these pages, and I will re-check each page while building.

**Format**
- Panel: main size choice (9:16, 4:5, 1:1, 5:4, 16:9), Brand kit chips with "None" and "+ New kit", footer "Templates are filtered to …". On a new reel also: template picker and "start from a product link".
- Stage: "Main size" label and size chip, template name, live preview (dashed blank frame on a new reel).
- Bottom: play, time, frame strip (empty placeholders on a new reel), frame count.
- Primary: Next: Photos ›

**Photos**
- Top bar: Undo, Redo.
- Panel: drop zone and "Choose photos" (up to 20), photo grid with drag to reorder, remove, click to jump.
- Stage: "Preview" label, size chip, live preview.
- Bottom: play, time, frame strip with drag to reorder and "+", frame count and length.
- Primary: Next: Edit ›

**Edit**
- Top bar: Undo, Redo, "Draft this reel" (staff only while the customer flag is off).
- Left: icon rail (Photo, Headline, Subline, Logo, own-style dots, hide/show panel) and the settings drawer: Brand kit dropdown, frame/element header with "Off brand" tag, the Fine-tune panels, AI suggestions, Background panel.
- Stage bar: "Preview as" five-size switch (main-size dot, "C" for customised, fit-problem dot), quick toolbar for the selected element, Grid, Safe zones (9:16).
- Canvas: editable preview, placeholder notice, "previewing another size" notice (Make main size / Customize / Reset to auto), fit warnings.
- Bottom: play, time, frame strip with timing, transitions, per-frame menu (duplicate, replace, colour frame, copy/paste style, delete), add photos, off-brand and warning marks, frame count, own-style legend.
- Also: "Draft this reel" offer card and dialog, staff/read-only banners.
- Primary: Next: Export ›

**Export**
- Panel: placeholder block, brand check, Thumbnail picker, platform pills, size cards, Custom Size, per-frame issues with "Fix in editor", Save as (MP4, GIF, HTML5 with banner link), quality settings, watermark and trial notes, progress, footer with file estimate and exports left. After export: file list, Download all, "Export more sizes", referral note, Directory invitation.
- Stage: "Previewing/Exported" label, one chip per chosen size, preview, "Exported" badge.
- Bottom: play, time, read-only strip, "Edit frames" link.
- Primary: Export N files, then Next: Share › once files are ready (Done when Share is switched off).

**Share**
- Panel: size and plan tags, "Download files", exported file list with Play, plan-ended notice, the full Directory form (brand page, name, category, title, description, moods, keywords, thumbnail, permission), staff publishing, status, Save button.
- Stage: "Exported" label, size chips, preview, "Exported" badge.
- Bottom: play, time, read-only strip, "Edit frames" link.
- Primary: Done

## What changes

1. **One shell for all five steps.** Edit moves onto `StudioShell`; its duplicate top bar, step strip, canvas and timeline wrappers are deleted. Each step passes only its panel, its stage bar and its primary button.
2. **Frame.** Full height, no page scroll, grid rows 56px top bar / 1fr body / 156px timeline (today 116px). App background #f5f5f7; top bar, panel and timeline white with hairlines.
3. **Top bar.** Becomes a three-column grid so the step bar is centred at every laptop width, including 1280 (today it drops to a second row below 1360px). Left and right columns shrink first: the reel name truncates and button labels shorten.
4. **Left panel, 428px.**
   - New Brand kit row at the top of every step: "Brand kit" label, dropdown, blue "Manage" link to Brand kit.
   - Header on Format, Photos, Export, Share: "Step N of 5" in small blue, a 20px title, and the step's existing one-line description moved up from the body.
   - Scrolling body, then the optional footer at 12.5px, hidden when empty.
   - Edit keeps its rail and drawer inside the same 428px until Prompt 3 replaces them with the frame header and collapse button.
5. **Stage.** 56px stage bar (label and segmented control left, chips right). Canvas: flat #ededf0, 24px corners, 20px margin. Preview sized by one ResizeObserver rule for all steps: largest box of the current ratio that fits, minus 40px each side and 56px top and bottom, animated over 280ms with the brief's easing. Mono label bottom-left, for example "9:16 · 1080 × 1920".
6. **Timeline.** The existing frame strip and play controls move into the 156px row unchanged; Prompt 7 redesigns them.
7. **Tokens.** The brief's names (--ink, --body, --muted, --faint, --blue, --blue-soft, --blue-text, --panel, --media, --line, --inner, --green, --off, --amber-soft), the five element colours, the mono stack and the easing are added as CSS variables for the studio. All but --faint already exist with the same values, so they point at the existing ones rather than repeating the hex codes.

## Things I am keeping that the brief does not mention, and where they go

- **"Use again with new photos"** stays in the ⋯ menu beside the two items you listed.
- **"Next: Share ›"** still appears on Export once files are ready; before that the button is "Export N files". Share shows "Done".
- **Edit's quick toolbar** stays in the stage bar for now, with Grid and Safe zones as chips on the right. The canvas already reserves the 56px for a floating toolbar.
- **Brand kit chips on Format** move into the new Brand kit row ("None" stays in the dropdown, "+ New kit" becomes "Manage"). The Edit drawer's dropdown moves to the same row.
- **Brand kit row on Export and Share** shows the kit and "Manage" but cannot switch kit, because those steps have no undo and a switch would restyle a reel that has just passed its brand check. Say if you want it switchable there.
- **Notices** (staff view, read-only, the Draft offer card, site banners) sit in a thin row between the top bar and the body that takes no space when empty.
- **New reel screen** (/app/new, before a reel exists) uses the same shell; its step bar stays non-clickable until the reel is created.
- **Phones and narrow windows (under 1000px)** keep today's stacked layout. This brief is laptop-first; say if you want that changed too.

One effect to know about: at 1280×800 the taller timeline and bigger canvas margins make a 9:16 preview about 400px tall, a little smaller than today.

## Technical details

- `src/components/app-ui/StudioLayout.tsx`: shell becomes `grid-rows-[56px_auto_minmax(0,1fr)_156px]`; top bar `grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`; `StudioTopBar` gains a `draft` slot; `StudioPanel` gains `description` and a shared `BrandKitBar`; `StudioCanvas` fit changes to `width - 80`, `height - 112`; `StageBar` 56px; `StudioBottom` 156px; `StudioStepStrip` shown only under 1000px.
- `src/components/editor/EditWorkspace.tsx`: remove `EditTopBar`, `EditStepStrip`, `EditCanvas`, `EditTimeline`; keep `EditRail`, `EditDrawer`. `Editor.tsx` renders through `StudioShell` with the same state, `useEditorDoc` undo stack and `InspectorActions`; no logic changes.
- `FormatStep.tsx`, `PhotosStep.tsx`, `NewReelScreen.tsx`, `ExportPage.tsx`, `ShareStep.tsx`: pass `description` and the kit row; `FormatChooser` loses its kit chips. Kit switching still goes through `useKitApplication` so undo and kit styling behave as now.
- `src/styles.css`: studio token aliases under `.ap-flow`, `--color-*` entries for any new utility names, canvas utility renamed from the outdated `ap-dot-grid`.
- Update the layout rule in `src/components/editor/AGENTS.md`.
- Unused leftovers (`StepShell`, `EditorHeader`) are left alone in this prompt.

## Checks

- Browser at 1440×900 and 1280×800 on all five steps and /app/new: no page scroll, step bar centred, preview box in the same position on every step, every control in the inventory above still present and working (rename, undo/redo, kit switch, reorder, play, export button state).
- Under 1000px: stacked layout unchanged.
- Existing tests and the build stay green. Nothing is published.
