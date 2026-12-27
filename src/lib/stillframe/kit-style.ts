import type { EditorDoc } from "./data";
import { textAt } from "./frame-text";
import { applyKitToDoc } from "./apply-kit";
import { FORMAT_RATIO, type Format, type Frame, type FrameVisualSettings, type KitStyle, type KitTextStyle, type KitVoice, type NamedBrandKit, type TextSettings } from "./types";

/** Text size as % of the frame's shorter side. */
export const KIT_SIZE_PCT = { headline: { s: 6, m: 8, l: 10 }, subline: { s: 3.5, m: 4.5, l: 5.5 } } as const;
export const KIT_FORMATS: Format[] = ["9:16", "4:5", "1:1", "5:4", "16:9"];
export const VOICE_LIMITS = { tone: 280, examples: 5, example: 160, banned: 50, word: 40 } as const;

/** size_px is measured against a 1080px-wide frame; convert a shorter-side % for this ratio. */
export function kitSizePx(part: "headline" | "subline", size: KitTextStyle["size"], format: Format): number | null {
  if (!size) return null;
  const r = FORMAT_RATIO[format]; // width / height
  const shorterOverWidth = r >= 1 ? 1 / r : 1;
  return Math.round(KIT_SIZE_PCT[part][size] * shorterOverWidth * 10.8);
}

const set = <T,>(v: T | null | undefined) => v !== null && v !== undefined;

export function hasKitStyle(style: KitStyle | null | undefined): boolean {
  if (!style) return false;
  const text = (t?: KitTextStyle | null) => Boolean(t && Object.values(t).some(set));
  return text(style.headline) || text(style.subline) || Boolean(style.colors_allowed)
    || Boolean(style.positions && Object.values(style.positions).some(Boolean))
    || set(style.subline_with_headline) || set(style.pace) || set(style.transition);
}

/** Saved font families are text styles, even without optional layout settings. */
export function hasBrandTextStyle(kit: NamedBrandKit | null | undefined): boolean {
  return Boolean(kit && (kit.headline_font?.trim() || kit.subline_font?.trim() || hasKitStyle(kit.style)));
}

export type KitStyleMode = "override" | "fill";

function styled<T extends Omit<TextSettings, "animation"> | null | undefined>(text: T, part: "headline" | "subline", k: KitStyle, format: Format, mode: KitStyleMode = "override"): T {
  if (!text) return text;
  const t = k[part] ?? {};
  const out = { ...text } as Record<string, unknown>;
  // "fill": a template's own value wins; the kit only fills what it leaves unset.
  const put = (key: string, v: unknown) => { if (set(v) && (mode === "override" || !set(out[key]))) out[key] = v; };
  put("font_weight", t.weight);
  put("size_px", kitSizePx(part, t.size, format));
  put("all_caps", t.all_caps);
  put("letter_spacing", t.letter_spacing);
  put("align", t.align);
  if (part === "headline") put("position", k.positions?.[format] || null);
  if (part === "subline") put("keep_under_headline", k.subline_with_headline);
  return out as T;
}

/** Writes only what the kit sets, at the base and every size. Text, colours, photos and logo stay. */
export function applyKitStyleToDoc(doc: EditorDoc, kit: NamedBrandKit | null | undefined, mode: KitStyleMode = "override"): EditorDoc {
  const k = kit?.style;
  if (!k || !hasKitStyle(k)) return doc;
  const main = doc.project.primary_format;
  const frames = doc.frames.map((frame, i) => {
    const headline = styled(frame.headline, "headline", k, main, mode);
    const subline = styled(frame.subline, "subline", k, main, mode);
    const fill = mode === "fill";
    if (headline && set(k.headline?.animation) && !(fill && set(headline.animation))) headline.animation = k.headline!.animation!;
    if (subline && set(k.subline?.animation) && !(fill && set(subline.animation))) subline.animation = k.subline!.animation!;
    const overrides: Partial<Record<Format, FrameVisualSettings>> = { ...(frame.format_overrides ?? {}) };
    // Sizes with their own stored settings get the kit style for that size; Auto sizes adapt from the main size.
    for (const f of Object.keys(overrides) as Format[]) {
      const own = overrides[f] ?? {};
      overrides[f] = {
        ...own,
        headline: styled(own.headline !== undefined ? own.headline : stripAnim(frame.headline), "headline", k, f, mode),
        subline: styled(own.subline !== undefined ? own.subline : stripAnim(frame.subline), "subline", k, f, mode),
      };
    }
    return { ...frame, headline, subline, format_overrides: overrides,
      ...(i > 0 && k.transition && !(fill && frame.transition_in?.type) ? { transition_in: { ...frame.transition_in, type: k.transition } } : {}) };
  });
  return { ...doc, project: { ...doc.project, ...(k.pace && !(mode === "fill" && doc.project.pace) ? { pace: k.pace } : {}) }, frames };
}

function stripAnim(t: TextSettings | null): Omit<TextSettings, "animation"> | null {
  if (!t) return t;
  const { animation: _a, ...rest } = t;
  return rest;
}

/** Allowed text colours, or null when the kit doesn't restrict them. */
export function kitSwatches(kit: NamedBrandKit | null | undefined): string[] | null {
  const k = kit?.style;
  if (!k?.colors_allowed) return null;
  const out = (kit?.colors ?? []).map((c) => c.toUpperCase());
  if (k.include_white) out.push("#FFFFFF");
  if (k.include_black) out.push("#000000");
  return Array.from(new Set(out));
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Removes any option containing a banned word or phrase (whole words, any case or accents). */
export function dropBanned(options: string[], banned: string[] | null | undefined): string[] {
  const list = (banned ?? []).map((w) => fold(w).trim()).filter(Boolean);
  if (!list.length) return options;
  return options.filter((o) => {
    const words = ` ${fold(o).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
    return !list.some((b) => words.includes(` ${b.replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `));
  });
}

/** Normalises a voice to its limits; returns null when empty. */
export function cleanVoice(v: KitVoice | null | undefined): KitVoice | null {
  if (!v) return null;
  const tone = (v.tone ?? "").trim().slice(0, VOICE_LIMITS.tone);
  const examples = (v.examples ?? []).map((e) => e.trim().slice(0, VOICE_LIMITS.example)).filter(Boolean).slice(0, VOICE_LIMITS.examples);
  const banned = Array.from(new Set((v.banned ?? []).map((w) => w.trim().slice(0, VOICE_LIMITS.word)).filter(Boolean))).slice(0, VOICE_LIMITS.banned);
  return tone || examples.length || banned.length ? { tone: tone || null, examples, banned } : null;
}

/**
 * Reels started from photos (no template) pick up the kit's text style the moment a frame's
 * headline or subline first gets words, without pressing "Apply style". Only that element is
 * restyled; words, photos, pace and transitions stay as they are.
 */
export function styleNewText(prev: EditorDoc, next: EditorDoc, kit: NamedBrandKit | null | undefined): EditorDoc {
  if (next.project.template_id || !hasBrandTextStyle(kit)) return next;
  const main = next.project.primary_format;
  const words = (f: Frame | undefined, el: "headline" | "subline") => (f ? textAt(f, main, el).trim() : "");
  const fresh = next.frames.map((f, i) => (["headline", "subline"] as const).filter((el) => words(f, el) && !words(prev.frames.find((p) => p.id === f.id) ?? prev.frames[i], el)));
  if (!fresh.some((els) => els.length)) return next;
  const styledDoc = applyKitStyleToDoc(applyKitToDoc(next, kit ?? null), kit);
  return { ...next, frames: next.frames.map((f, i) => {
    const els = fresh[i] ?? [];
    const s = styledDoc.frames[i];
    if (!els.length || !s) return f;
    let out: Frame = { ...f, format_overrides: { ...(f.format_overrides ?? {}) } };
    for (const el of els) {
      out = { ...out, [el]: s[el] };
      for (const fmt of Object.keys(out.format_overrides ?? {}) as Format[]) {
        const own = out.format_overrides![fmt];
        if (own && own[el] !== undefined && own[el] !== null) out.format_overrides![fmt] = { ...own, [el]: s.format_overrides?.[fmt]?.[el] ?? own[el] };
      }
    }
    return out;
  }) };
}
