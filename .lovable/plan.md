# Studio re-layout: the ten prompts

Ground rule for all of them: a re-layout of the live app, not a rebuild. Every feature, the data model, autosave, undo/redo, the renderer and export pipeline, AI suggestions, "Draft this reel", Brand kits and the export count stay. Settings may move; none are removed. Anything a prompt seems to drop is kept, and I say where it went.

## Sequence and status

| Prompt | What it does | Status |
| --- | --- | --- |
| 1 | Shared frame (StudioShell) | Built, not published |
| 2 | Control kit | Waiting for the prompt |
| 3 to 7 | Rebuild the Edit step (3: frame header and collapse button, 7: timeline) | Waiting for the prompts |
| 8 | Format, Photos, Export and Share into the same frame | Partly done already, see below |
| 9 | Tooltips | Waiting for the prompt |
| 10 | QA | Waiting for the prompt |

## What Prompt 1 left for later prompts

- **Prompt 2:** Edit's quick toolbar is cramped at 1280×800 (font name truncates, "All frames" wraps). The control kit is the natural place to fix it.
- **Prompt 3:** Edit still shows its icon rail and settings drawer inside the 428px panel; the Brand kit row has no collapse button yet.
- **Prompt 7:** the timeline row is 156px tall but still holds the old frame strip and play controls.
- **Prompt 8:** Format, Photos, Export, Share and the New reel screen already sit in the shared frame, with the Brand kit row, the "Step N of 5" header and the same preview position. Prompt 8 should therefore only need to restyle what is inside their panels with the Prompt 2 controls, unless it asks for more.
- **Prompt 10:** nothing in Prompt 1 was clicked through by hand (rename, undo, kit switching, reordering, an export). QA should cover those on the new layout.

## How I will handle each prompt

1. List what the affected screen has today before changing it.
2. Plan the change, naming anything kept that the prompt does not mention and where it goes.
3. Build after approval, check at 1440×900 and 1280×800, run the tests, and leave it unpublished.

## Next step

Send Prompt 2 (the control kit).
