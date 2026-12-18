# Rules for this folder
- The editor holds one in-memory document with undo history (`src/components/editor/use-editor.ts`) and autosaves diffs via `saveEditorDoc` in `data.ts`.
- Slider drags use undo keys prefixed `drag:` which coalesce regardless of time, so one drag = one undo step.
- All five reel steps and the New reel screen render through `StudioShell` in `src/components/app-ui/StudioLayout.tsx` (grid rows 56px top bar / notices / body / 156px timeline, 428px panel with `StudioKitRow` on top, one `StudioCanvas` fit rule), so the preview never moves between steps; a step passes only its panel, stage bar, timeline content and primary button, never its own top bar or canvas.
- Edit passes its rail + drawer (`EditWorkspace.tsx`) as the panel with `panelFit` and `narrow="fixed"`; quick controls in `EditToolbar.tsx` call the same `InspectorActions` as the drawer so undo stays one stack. The drawer shows one `Inspector` `section` at a time.
- Studio colours, mono stack and easing are the `--studio-*` aliases on `.ap-flow` in `src/styles.css`, each pointing at an existing `--ap-*` value so there is one source per colour.

- All five reel steps share AdMenu archive/reuse/staff rows; Help is a top-bar control and staff publishing stays in Share, so controls do not duplicate document editing.

- Edit drawer Fine-tune preferences hydrate from browser storage; kit-compliance.ts compares only defined kit properties and resets one panel across sizes through the shared style helpers in a single editor undo action.
- Settings on all five steps use only the control kit in `src/components/app-ui/controls.tsx` (SettingRow, PillSwitch, DropdownPill, RangeSlider, picture tiles, OutlineButton, Toggle, PositionPicker, Chip); Inspector `Field`/`Segmented`/`ElementSlider`/`PositionGrid` are thin wrappers over it, so a new setting never styles its own control and sliders stay blue.
