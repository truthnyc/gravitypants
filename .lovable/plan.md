# Brand kits that define look and voice

Every new setting is optional. A kit that leaves them empty behaves exactly as it does today.

## What you will see

**Brand kit page**: each kit gets three new folded sections that start closed.
- **Text style**: separate controls for headline and subline. Weight, size (Small, Medium or Large), all caps, letter spacing and alignment. Each one can be left as "Reel decides".
- **Layout and motion**:
  - Allowed text colours: the kit's colours, plus white and black if you tick them.
  - Default headline position for each of the five sizes, using the nine-spot grid.
  - "Subline stays with headline" on or off.
  - Headline animation, subline animation, pace and transition.
- **Voice**: a short tone description (up to 280 characters), up to five example lines and a list of words never to use.

**Editor**
- A new reel starts from the linked kit's style at every size.
- When a kit sets allowed colours, the text colour swatches show only those colours. Colours already on a reel stay as they are and show as "Not in kit".
- Switching kits on an existing reel still changes only the logo and fonts. The toast reads "<Kit> applied: logo and fonts." and has two buttons: Undo, and "Apply <Kit> style to this reel". The style button is one undo step and saves automatically. It shows only when the kit has style settings.

**Copy suggestions**: the kit's tone, example lines and banned words go to the copy writer along with the brand name. The rule against inventing prices or facts stays. Any suggestion that contains a banned word is removed on our side before you see it, whatever the AI returns.

## Database change (for your review)

```sql
ALTER TABLE public.brand_kits
  ADD COLUMN style jsonb,   -- null = no style settings (today's behaviour)
  ADD COLUMN voice jsonb;   -- null = brand name only, as today
COMMENT ON COLUMN public.brand_kits.style IS
  'Optional: {headline,subline:{weight,size:"s"|"m"|"l",all_caps,letter_spacing,align,animation},
   colors_allowed:bool, include_white:bool, include_black:bool,
   positions:{"9:16"|"4:5"|"1:1"|"5:4"|"16:9": anchor}, subline_with_headline:bool, pace, transition}';
COMMENT ON COLUMN public.brand_kits.voice IS
  'Optional: {tone:text<=280, examples:text[]<=5, banned:text[]<=50}';
```

- Nothing is removed and no existing kit changes. Both new columns start empty.
- Who can see and edit kits stays the same: the current team access and Team-plan rules.
- The server checks the shape and limits of both fields when a kit is saved. The browser is not trusted to do this.

## Technical details

- **Types** (`types.ts`): `KitStyle` and `KitVoice` are optional on `NamedBrandKit`. Size maps to a share of the frame's shorter side: headline 6, 8 or 10%, subline 3.5, 4.5 or 5.5%. It is converted to `size_px` for each size.
- **`apply-kit.ts`**:
  - `applyKitToDoc(doc, kit)` is not changed: it still sets logo and fonts only.
  - New `applyKitStyleToDoc(doc, kit)` writes only the fields the kit sets. It updates the base text and every `format_overrides[format]` headline and subline, the positions for each size, `keep_under_headline`, animations, pace and transition. Placeholder text, colours, photos and logo layout are left alone.
  - New `kitSwatches(kit)` returns the allowed colours, or nothing when unrestricted.
- **New reels**: the create and duplicate-from-kit path in `data.ts` runs `applyKitToDoc` and then `applyKitStyleToDoc`.
- **Repair on open**: `needsKitRepair` still compares only logo and fonts, so opening a reel never restyles it.
- **Toast action**: in `use-kit-application.ts`.
- **Swatches**: filtered in the Inspector colour control.
- **Copy suggestions**:
  - `copy-suggest.functions.ts` reads the reel's kit voice on the server, from the caller's workspace. It is never taken from the browser.
  - `CopySubject` gets an optional `voice`.
  - `writeCopy` adds tone, examples and "Never use these words: …" to the prompt.
  - New `dropBanned(options, banned)` removes any option that contains a banned word, matching whole words and ignoring capitals and accents. It runs after `parseOptions`.
  - AI suggestions stay on paid plans only.
- **Tests** (`tests/kit-style.test.ts`):
  1. A kit with no new fields: style-apply output equals the input, and `applyKitToDoc` output matches today's.
  2. Kit style on a new reel: weight, size, caps, spacing, alignment, position and animation are set at all five sizes, and the colour and text in each size's settings are kept.
  3. Banned words are never returned, including different capitals, accents and words with punctuation attached.
  4. The style apply is one undo step that restores the previous reel.
- `AGENTS.md` rule: kit style applies only to new reels or when someone asks for it. Kit voice is read on the server.
- `roadmap.md` entry. Not published.

## Assumptions (say if any are wrong)
- Size steps: Small/Medium/Large = headline 6, 8 or 10% and subline 3.5, 4.5 or 5.5% of the shorter side.
- Default positions apply to the headline. The subline follows when "stays with headline" is on.
- The banned-word filter can return fewer than three suggestions instead of asking the AI again.
