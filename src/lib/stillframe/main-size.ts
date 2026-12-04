import type { EditorDoc } from "./data";
import type { Format, TextSettings } from "./types";
import { resolveDoc } from "@/render/renderFrame";
import { customFromOverrides, formatMode } from "./format-settings";

/** The five ad sizes, with the same names on every step. Order is the order users see. */
export const MAIN_SIZES: { format: Format; name: string; width: number; height: number }[] = [
  { format: "9:16", name: "Vertical", width: 1080, height: 1920 },
  { format: "4:5", name: "Portrait", width: 1080, height: 1350 },
  { format: "1:1", name: "Square", width: 1080, height: 1080 },
  { format: "16:9", name: "Landscape", width: 1920, height: 1080 },
  { format: "5:4", name: "Wide", width: 1350, height: 1080 },
];

export const sizeOf = (f: Format) => MAIN_SIZES.find((s) => s.format === f) ?? MAIN_SIZES[1]!;
/** "Portrait 4:5" */
export const sizeLabel = (f: Format) => `${sizeOf(f).name} ${f}`;
/** "1080 × 1350" */
export const sizePixels = (f: Format) => `${sizeOf(f).width} × ${sizeOf(f).height}`;
/** Export size id for a format ("4:5" -> "4x5"). */
export const sizeIdOf = (f: Format) => f.replace(":", "x") as "9x16" | "4x5" | "1x1" | "16x9" | "5x4";

type Images = Map<string, HTMLImageElement>;
type Ctx = CanvasRenderingContext2D | null;

const withoutKeys = <T extends object>(o: T | null | undefined, keys: string[]) =>
  o ? (Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) as T) : o;
const PHOTO_MOTION = ["movement", "movement_intensity", "zoom_start", "zoom_end", "pan_x", "pan_y"];

/**
 * Takes over a size: stores what it currently shows (the adapted look) as its own overrides, then
 * marks it Custom so later main-size edits no longer move it. Text animation, timing and motion stay shared.
 */
export function customizeFormat(doc: EditorDoc, format: Format, images?: Images, ctx?: Ctx): EditorDoc {
  const p = doc.project;
  if (formatMode(p, format) !== "auto") return doc;
  const r = resolveDoc(doc, format, images, ctx);
  const logo = r.project.logo;
  const pos = logo.positions?.[format] ?? "top-right";
  const frame_positions = { ...p.logo.frame_positions };
  doc.frames.forEach((f, i) => {
    const chosen = r.perFrame[i]?.project.logo.frame_positions?.[f.id]?.[format] ?? logo.frame_positions?.[f.id]?.[format];
    const { [format]: _drop, ...rest } = frame_positions[f.id] ?? {};
    frame_positions[f.id] = chosen && chosen !== pos ? { ...rest, [format]: chosen } : rest;
  });
  const { format_overrides: _o, positions: _p, frame_positions: _fp, kit_stamp: _k, ...visualLogo } = logo;
  const shrink = (i: number) => (r.perFrame[i]?.project.logo.size_pct ?? logo.size_pct ?? 16) / (logo.size_pct ?? 16);
  return {
    project: {
      ...p,
      custom_formats: [...new Set([...(p.custom_formats ?? []), format])],
      logo: { ...p.logo, positions: { ...p.logo.positions, [format]: pos }, frame_positions,
        format_overrides: { ...p.logo.format_overrides, [format]: { ...visualLogo, size_pct: (logo.size_pct ?? 16) * Math.min(...doc.frames.map((_, i) => shrink(i)), 1) } } },
    },
    frames: doc.frames.map((f, i) => {
      const rf = r.frames[i] ?? f;
      const text = (t: TextSettings | null) => withoutKeys(t, ["animation"]);
      return { ...f, format_overrides: { ...f.format_overrides, [format]: {
        photo: withoutKeys(rf.photo ?? {}, PHOTO_MOTION),
        headline: text(rf.headline), subline: text(rf.subline),
        logo_visible: rf.logo_visible, logo_variant: rf.logo_variant ?? null,
      } } };
    }),
  };
}

/** Gives a size back to automatic adaptation: clears everything it stored for itself. */
export function resetFormatToAuto(doc: EditorDoc, format: Format): EditorDoc {
  const p = doc.project;
  if (format === p.primary_format) return doc;
  const { [format]: _l, ...logoOverrides } = p.logo.format_overrides ?? {};
  const { [format]: _pos, ...positions } = p.logo.positions ?? {};
  const frame_positions = Object.fromEntries(Object.entries(p.logo.frame_positions ?? {}).map(([id, v]) => {
    const { [format]: _x, ...rest } = v;
    return [id, rest];
  }));
  return {
    project: { ...p, custom_formats: (p.custom_formats ?? customFromOverrides(p, doc.frames)).filter((f) => f !== format),
      logo: { ...p.logo, format_overrides: logoOverrides, positions, frame_positions } },
    frames: doc.frames.map((f) => {
      const { [format]: _o, ...rest } = f.format_overrides ?? {};
      return { ...f, format_overrides: rest };
    }),
  };
}

/**
 * Makes `format` the ad's main size without anything jumping: an Auto target first stores its
 * currently adapted look, then every other size adapts from it (Custom sizes stay Custom).
 * `_kitPositions` is kept for callers; the logo stays where it was shown.
 */
export function refitForMainSize(doc: EditorDoc, format: Format, _kitPositions?: Partial<Record<Format, string>> | null, images?: Images, ctx?: Ctx): EditorDoc {
  const start = doc.project.custom_formats ? doc : { ...doc, project: { ...doc.project, custom_formats: customFromOverrides(doc.project, doc.frames) } };
  if (format === start.project.primary_format) return start;
  const baked = customizeFormat(start, format, images, ctx);
  const p = baked.project;
  return {
    ...baked,
    project: {
      ...p,
      primary_format: format,
      formats: p.formats.includes(format) ? p.formats : [...p.formats, format],
      custom_formats: (p.custom_formats ?? []).filter((f) => f !== format),
    },
  };
}
