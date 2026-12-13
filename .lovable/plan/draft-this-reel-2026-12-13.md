# Draft this reel

One AI pass that writes and lays out the whole reel from its photos, inside the brand kit, offered as three variants to preview and pick.

## What the user sees

- **After photos are added** (new reel from photos, or photos added to an empty reel): a calm card "Draft this reel from your photos" with Draft and Not now.
- **In Edit**: a "Draft this reel" button in the top bar next to the "?" help button.
- Free plan: same locked state and upgrade prompt as Suggest. No AI call is made.
- While drafting: a dialog with progress steps ("Looking at your photos", "Writing three drafts", "Checking text fits every size") and Cancel. Cancel only closes the dialog; the run still finishes in the background and is discarded.
- Result: three variants side by side (stacked on phone), each a small playable preview at the main size with Play/Pause, plus its photo order and text listed underneath.
- "Replace my text" checkbox, off by default. When off, any headline or subline the user already wrote is kept and only empty ones are filled.
- "Use this draft" applies it as one undo step (top-bar Undo or Ctrl+Z reverts everything), then autosaves.
- Error state: plain message ("Couldn't draft this reel right now") with Try again; out of credits / busy get their own wording. Nothing in the reel changes on failure.

## What a draft changes, and what it never touches

Changes: photo order, headline and subline per photo, text position per photo (one of the nine anchors).
Never changes: photo crop, scale, framing, movement, logo, kit fonts, colours, animation, pace, transition. Styles come from the kit through the existing shared kit-styling helper; if the kit has no style, the reel's current style stays.

## Guardrails

- Prompt: kit tone, example lines, banned words; the existing "never invent prices, discounts or facts" rule from Suggest, extended to "only describe what is visible or already written".
- Server filter: banned words dropped with the existing whole-word filter; any line with a price, %, currency symbol or "off/sale/discount" claim not already in the user's text is removed.
- Fit: every variant is checked in the browser with the same fit check the timeline's amber dot uses, at every size the reel has. A line that doesn't fit is first shortened (try the other AI-provided shorter alternate, then drop the subline), then the photo's text is left empty. A variant left with no text at all is dropped; if fewer than one variant survives, show the error with Try again.
- Positions are validated against the nine anchors; anything else falls back to the kit's default position.

## Model call and time

- One call per draft: `openai/gpt-6-astra` on the Responses surface (the project's standard), streamed to the end on the server, structured JSON output with a strict schema (3 variants × order, per-photo headline, short alternate, subline, anchor). Low reasoning effort.
- Images: up to 12 photos, each downscaled to 512 px on the long side (JPEG) via signed links from the reel's own storage, read as the signed-in user.
- Expected time: about 15–30 seconds for a typical 5–8 photo reel, up to ~45 seconds at 12 photos. No timeout is added; the run always completes.
- Cost: one AI request per press of Draft / Try again; never automatic.

## Technical details

- `src/lib/stillframe/draft-reel.functions.ts`: `draftReel` server function with `requireSupabaseAuth`; reads project, frames and kit through RLS; same paid check as `suggestFrameCopy` (`effective_billing` + `is_platform_admin`), returns `{ locked: true }` on Free; also refuses reels with no photos.
- `src/lib/stillframe/draft-reel.server.ts`: prompt build, gateway call, parse and validation (zod), banned-word and price/fact filter. Uses the native Gateway SDK `streamResponse` per the AI folder rule.
- `src/lib/stillframe/draft-reel.ts` (pure, shared): `applyDraftToDoc(doc, variant, kit, { replaceText })` — reorders frames, writes text at base and every existing size override, positions per size, then runs `applyKitStyleToDoc` limited to text style; leaves photo fields untouched. Plus `fitDraft(doc, variant, measure)` that runs the existing fit check per size and shortens/drops.
- `src/components/editor/DraftReelDialog.tsx`: progress, three previews using the existing `renderAt()` preview, Replace my text, Use this draft through the editor's single undo action.
- Wiring: Edit top bar button (`EditWorkspace.tsx`), post-photos offer in the editor after the photo step.
- No database change. No new tables or columns.
- Tests (`tests/draft-reel.test.ts`): kit styling only from kit; banned words never returned; invented price lines removed; user text kept unless replace; photo crop/framing unchanged; one undo step restores the previous reel; text that doesn't fit at a secondary size is shortened or dropped; Free plan returns locked.
- AGENTS rule for the draft module; roadmap entry. Not published.

## Assumptions to correct if wrong

- "Main size" is the reel's current main size; other sizes are only fit-checked, not separately drafted.
- Up to 12 photos are sent; longer reels draft the first 12 and keep the rest in place after them.
