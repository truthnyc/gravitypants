// One source of truth for a reel's words. The base headline/subline text always equals the main
// size's words; another size either shares them (stores no text of its own) or has its own words.
// Every writer goes through setFrameText/syncBaseText, every reader through textAt/frameWords.
import { isPlaceholderText } from "./placeholder-text";

export type TextEl = "headline" | "subline";
type T = { text?: string | null; [k: string]: unknown } | null | undefined;
type Own = Partial<Record<TextEl, T>> & Record<string, unknown>;
export type TextFrame = { headline?: T; subline?: T; format_overrides?: Record<string, Own | undefined> | null };

const ALL_FORMATS = ["9:16", "4:5", "1:1", "5:4", "16:9"];

/** Stored words of one element at a size: the size's own text, otherwise the base. Null when hidden at that size. */
export function rawTextAt(frame: TextFrame, format: string | null | undefined, el: TextEl): string | null {
  const own = format ? frame.format_overrides?.[format]?.[el] : undefined;
  if (own === null) return null;
  if (own && own.text !== undefined && own.text !== null) return String(own.text);
  const base = frame[el];
  return base ? String(base.text ?? "") : (own ? "" : null);
}

/** Words a size shows: placeholders count as empty, never as text. */
export function textAt(frame: TextFrame, format: string | null | undefined, el: TextEl): string {
  const t = rawTextAt(frame, format, el) ?? "";
  return isPlaceholderText(t) ? "" : t;
}

/** Headline and subline a size shows (the main size when none is given). */
export function frameWords(frame: TextFrame, format: string | null | undefined): { headline: string; subline: string } {
  return { headline: textAt(frame, format, "headline"), subline: textAt(frame, format, "subline") };
}

/** True when the size stores its own words for this element. */
const hasOwnWords = (frame: TextFrame, format: string, el: TextEl) => {
  const own = frame.format_overrides?.[format]?.[el];
  return !!own && own.text !== undefined && own.text !== null;
};

function setOwn<F extends TextFrame>(frame: F, format: string, el: TextEl, text: string): F {
  const own = frame.format_overrides?.[format] ?? {};
  return { ...frame, format_overrides: { ...(frame.format_overrides ?? {}), [format]: { ...own, [el]: { ...(own[el] ?? {}), text } } } };
}

/**
 * Sets the base words and keeps every other size showing what it showed before: sizes that inherit
 * the base and showed different words are pinned to their old words. Used by sync and repair.
 */
function setBase<F extends TextFrame>(frame: F, main: string, el: TextEl, text: string, follow: (format: string) => boolean, sizes: readonly string[]): F {
  let next = frame;
  for (const f of sizes) {
    if (f === main) continue;
    const own = frame.format_overrides?.[f]?.[el];
    if (own === null || hasOwnWords(frame, f, el)) continue;
    const before = rawTextAt(frame, f, el) ?? "";
    if (before !== text && !follow(f)) next = setOwn(next, f, el, before);
  }
  return { ...next, [el]: { ...(frame[el] ?? {}), text } };
}

/**
 * The one writer for words. Editing the main size updates the base, the main size and every size
 * sharing its words; editing another size gives that size its own words.
 */
export function setFrameText<F extends TextFrame>(frame: F, main: string, format: string, el: TextEl, text: string, sizes: readonly string[] = ALL_FORMATS): F {
  if (format !== main) return setOwn(frame, format, el, text);
  const old = rawTextAt(frame, main, el) ?? "";
  const shares = (f: string) => (rawTextAt(frame, f, el) ?? "") === old;
  let next = setBase(frame, main, el, text, shares, sizes);
  for (const f of ALL_FORMATS) {
    if (f === main || !hasOwnWords(frame, f, el)) continue;
    if (shares(f)) next = setOwn(next, f, el, text);
  }
  if (hasOwnWords(frame, main, el)) next = setOwn(next, main, el, text);
  return next;
}

/** Makes the base text equal the main size's words without changing what any size shows. */
export function syncBaseText<F extends TextFrame>(frame: F, main: string, sizes: readonly string[] = ALL_FORMATS): F {
  let next = frame;
  for (const el of ["headline", "subline"] as const) {
    const shown = rawTextAt(next, main, el);
    if (shown === null) continue; // Hidden at the main size: leave the base alone.
    if ((next[el]?.text ?? null) === shown) continue;
    if (!next[el] && shown === "") continue;
    next = setBase(next, main, el, shown, () => false, sizes);
  }
  return next;
}

/** Removes stored starter text where it is not what the size shows, and from new frames. */
export function stripHiddenPlaceholders<F extends TextFrame>(frame: F, main: string, sizes: readonly string[] = ALL_FORMATS): F {
  let next = frame;
  for (const el of ["headline", "subline"] as const) {
    const base = next[el];
    if (!base || !isPlaceholderText(base.text ?? "")) continue;
    const visibleSomewhere = [main, ...sizes].some((f) => rawTextAt(next, f, el) === base.text);
    if (!visibleSomewhere) next = { ...next, [el]: { ...base, text: "" } };
  }
  return next;
}
