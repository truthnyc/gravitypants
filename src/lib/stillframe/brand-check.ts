// Export-step brand check: warnings only, never blocks. Reuses kit-compliance markers/resets,
// apply-kit logo identity, the shared frame text reader and the editor fit check results.
import type { EditorDoc } from "./data";
import type { Format, NamedBrandKit, TextSettings } from "./types";
import { applyKitToDoc, hasReelLogoOverride, useKitLogoInDoc } from "./apply-kit";
import { frameBrandMarkers, resetFrameToBrand } from "./kit-compliance";
import { kitSwatches } from "./kit-style";
import { textAt, type TextEl } from "./frame-text";
import { formatMode, projectForFormat, resolveFrameData } from "./format-settings";

export type CheckKit = Parameters<typeof resetFrameToBrand>[1];
export type BrandFix = "kit-logo" | "brand-style" | "contrast-color";
export type BrandCheckItem = {
  kind: "logo" | "style" | "contrast" | "fit";
  /** 0-based frame index; null means every photo (the reel logo). */
  frame: number | null;
  format: Format;
  part: TextEl | "logo";
  message: string;
  fix?: { type: BrandFix; label: string; color?: string };
};
/** Average brightness (0-1, gamma-encoded) of the photo area behind a text block, or null when unmeasured. */
export type MeasureBackground = (frame: number, format: Format, el: TextEl) => number | null;
export type FitResult = { format: string; frame: number; text: string };

const MIN_CONTRAST = 3;
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export function hexLuminance(hex: string): number {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return 1;
  return 0.2126 * lin(((n >> 16) & 255) / 255) + 0.7152 * lin(((n >> 8) & 255) / 255) + 0.0722 * lin((n & 255) / 255);
}
export function contrastRatio(a: number, b: number): number {
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}
/** Colours the kit allows for text: its restricted swatches, otherwise its colours plus white and black. */
export function kitTextColors(kit: CheckKit): string[] {
  return kitSwatches(kit) ?? [...new Set([...(kit.colors ?? []).map((c) => c.toUpperCase()), "#FFFFFF", "#000000"])];
}

const logoIds = (doc: EditorDoc, format: Format) => {
  const l = projectForFormat(doc.project, format).logo;
  return [l.path ?? null, l.dark_path ?? null, l.light_path ?? null];
};
const label = (el: TextEl) => (el === "headline" ? "Headline" : "Subline");

export function brandCheck(doc: EditorDoc, kit: CheckKit | null | undefined, formats: Format[], opts: { fit?: FitResult[]; measure?: MeasureBackground } = {}): BrandCheckItem[] {
  const items: BrandCheckItem[] = [];
  const sizes = [...new Set(formats)];
  const logoShown = doc.frames.some((f) => f.logo_visible !== false);
  if (kit && (kit.logo_url || kit.logo_dark_url) && logoShown && !hasReelLogoOverride(doc)) {
    const expected = applyKitToDoc(doc, kit as NamedBrandKit);
    for (const format of sizes) {
      if (JSON.stringify(logoIds(doc, format)) !== JSON.stringify(logoIds(expected, format)))
        items.push({ kind: "logo", frame: null, format, part: "logo", message: "Logo differs from the brand kit", fix: { type: "kit-logo", label: "Use kit logo" } });
    }
  }
  doc.frames.forEach((frame, i) => {
    for (const format of sizes) {
      const markers = kit ? frameBrandMarkers(doc, kit, i, format) : null;
      const data = resolveFrameData(doc.project, frame, format);
      for (const el of ["headline", "subline"] as const) {
        if (!textAt(frame, format, el).trim()) continue;
        if (markers?.[el]) items.push({ kind: "style", frame: i, format, part: el, message: `${label(el)} is outside the brand style`, fix: { type: "brand-style", label: "Reset to brand style" } });
        const bg = opts.measure?.(i, format, el);
        if (bg === null || bg === undefined) continue;
        const bgLum = lin(bg);
        const current = (data[el] as TextSettings | null | undefined)?.color ?? "#FFFFFF";
        const ratio = contrastRatio(hexLuminance(current), bgLum);
        if (ratio >= MIN_CONTRAST) continue;
        const best = kit ? kitTextColors(kit).map((c) => ({ c, r: contrastRatio(hexLuminance(c), bgLum) })).sort((a, b) => b.r - a.r)[0] : undefined;
        items.push({ kind: "contrast", frame: i, format, part: el, message: `${label(el)} is hard to read on this photo`,
          ...(best && best.r > ratio && best.c.toUpperCase() !== current.toUpperCase() ? { fix: { type: "contrast-color" as const, label: "Switch to a clearer kit colour", color: best.c } } : {}) });
      }
    }
  });
  for (const issue of opts.fit ?? []) {
    if (!sizes.includes(issue.format as Format)) continue;
    const part = issue.text.includes("subline") ? "subline" : issue.text.includes("logo") && !issue.text.includes("headline") ? "logo" : "headline";
    items.push({ kind: "fit", frame: issue.frame, format: issue.format as Format, part, message: issue.text.charAt(0).toUpperCase() + issue.text.slice(1) });
  }
  return items;
}

/** Applies one item's fix as a single document change. */
export function applyBrandFix(doc: EditorDoc, kit: CheckKit, item: BrandCheckItem): EditorDoc {
  const fix = item.fix;
  if (!fix) return doc;
  if (fix.type === "kit-logo") return useKitLogoInDoc(doc, kit as NamedBrandKit);
  if (item.frame === null || item.part === "logo") return doc;
  if (fix.type === "brand-style") return resetFrameToBrand(doc, kit, item.frame, item.part);
  const el = item.part;
  const color = fix.color;
  if (!color) return doc;
  return { ...doc, frames: doc.frames.map((f, i) => {
    if (i !== item.frame) return f;
    // Auto sizes follow the main size, so the colour is written where that size reads it from.
    const target = formatMode(doc.project, item.format) === "auto" ? doc.project.primary_format : item.format;
    const own = f.format_overrides?.[target];
    if (own?.[el] === null) return f;
    return { ...f, format_overrides: { ...f.format_overrides, [target]: { ...own, [el]: { ...(own?.[el] ?? {}), color } } } };
  }) };
}

export function brandCheckSummary(n: number): string {
  return n === 1 ? "1 thing to check" : `${n} things to check`;
}
