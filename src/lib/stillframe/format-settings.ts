import type { Format, Frame, FrameVisualSettings, LogoSettings, PhotoSettings, Project, TextSettings } from "./types";
import { FORMAT_SIZE } from "@/render/formats";
import { photoOffset, photoScale } from "./framing";

export const REEL_FORMATS: Format[] = ["9:16", "4:5", "1:1", "5:4", "16:9"];
const MOTION_KEYS = new Set(["movement", "movement_intensity", "zoom_start", "zoom_end", "pan_x", "pan_y"]);

export function frameForFormat(frame: Frame, format: Format): Frame {
  const { format_overrides, ...base } = frame;
  const own = format_overrides?.[format];
  if (!own) return base;
  const text = (el: "headline" | "subline") => {
    if (own[el] === null) return null;
    if (!own[el]) return base[el];
    return { ...base[el], ...own[el], animation: base[el]?.animation ?? "none" };
  };
  const visualPhoto = Object.fromEntries(Object.entries(own.photo ?? {}).filter(([k]) => !MOTION_KEYS.has(k)));
  return { ...base, photo: { ...base.photo, ...visualPhoto }, headline: text("headline"), subline: text("subline"),
    logo_visible: own.logo_visible ?? base.logo_visible, logo_variant: own.logo_variant ?? base.logo_variant ?? null };
}

/** A size's own settings only (base + that size's overrides), ignoring Auto derivation. */
export function ownProjectForFormat(project: Project, format: Format): Project {
  const { format_overrides, ...logo } = project.logo;
  return { ...project, logo: { ...logo, ...format_overrides?.[format] } };
}

/* ------------------------------------------------------------ Auto / Custom sizes */

export type FormatMode = "main" | "auto" | "custom";

/**
 * The main size is the source. Other sizes are Custom when listed in `custom_formats`, otherwise
 * Auto (derived from the main size). A project without the field (legacy in-memory objects such as
 * template previews) keeps every size's own settings, exactly as before Auto existed.
 */
export function formatMode(project: Pick<Project, "primary_format" | "custom_formats">, format: Format): FormatMode {
  if (format === project.primary_format) return "main";
  if (!project.custom_formats) return "custom";
  return project.custom_formats.includes(format) ? "custom" : "auto";
}

/** Shorter side relative to width: the renderer scales by width, so this keeps sizes relative to the shorter side. */
export const unitOf = (f: Format) => Math.min(FORMAT_SIZE[f].width, FORMAT_SIZE[f].height) / FORMAT_SIZE[f].width;
export const adaptFactor = (from: Format, to: Format) => unitOf(to) / unitOf(from);

/** Migration rule: a non-main size with any stored override is Custom; the rest are Auto. */
export function customFromOverrides(project: Pick<Project, "primary_format" | "logo">, frames: Pick<Frame, "format_overrides">[]): Format[] {
  const filled = (v: unknown) => Boolean(v && typeof v === "object" && Object.keys(v).length);
  return REEL_FORMATS.filter((f) => f !== project.primary_format && (filled(project.logo.format_overrides?.[f]) || frames.some((fr) => filled(fr.format_overrides?.[f]))));
}

const scaleText = (t: TextSettings | null, k: number, def: number, maxPct: number | null): TextSettings | null => {
  if (!t) return t;
  return {
    ...t,
    size_px: (t.size_px ?? def) * k,
    ...(t.mode === "image" ? { image_size_pct: (t.image_size_pct ?? 30) * k } : {}),
    ...(maxPct !== null && t.max_width_pct === undefined ? { max_width_pct: maxPct } : {}),
  };
};

/** Landscape wrap width for Auto sizes: min(safe width, 84% W, 1.4 × shorter side), as % of W. */
export function autoMaxWidthPct(format: Format): number | null {
  const { width: W, height: H } = FORMAT_SIZE[format];
  if (W <= H) return null;
  return (Math.min(0.84 * W, 1.4 * Math.min(W, H)) / W) * 100;
}

/** Frame settings for a size: main/custom use their own overrides; Auto adapts the main size's. */
export function resolveFrameData(project: Pick<Project, "primary_format" | "custom_formats">, frame: Frame, format: Format): Frame {
  if (formatMode(project, format) !== "auto") return frameForFormat(frame, format);
  const main = project.primary_format;
  const m = frameForFormat(frame, main);
  const k = adaptFactor(main, format);
  const cap = autoMaxWidthPct(format);
  return { ...m, headline: scaleText(m.headline, k, 108, cap), subline: scaleText(m.subline, k, 48, cap) };
}

/** Project (logo) settings for a size, Auto sizes derived from the main size. */
export function projectForFormat(project: Project, format: Format): Project {
  const own = ownProjectForFormat(project, format);
  if (formatMode(project, format) !== "auto") return own;
  const main = project.primary_format;
  const m = ownProjectForFormat(project, main).logo;
  const k = adaptFactor(main, format);
  const frame_positions = Object.fromEntries(Object.entries(m.frame_positions ?? {}).map(([id, pos]) => {
    const { [format]: _drop, ...rest } = pos;
    return [id, pos[main] ? { ...rest, [format]: pos[main] } : rest];
  }));
  return { ...project, logo: { ...m, size_pct: (m.size_pct ?? 16) * k,
    positions: { ...m.positions, [format]: m.positions?.[main] ?? "top-right" }, frame_positions } };
}

/**
 * Photo for an Auto size: finds the image point at the centre of the main size's visible area and
 * centres it in the target size, clamped so the photo still covers the frame (cover crops only).
 */
export function adaptPhoto(photo: PhotoSettings, from: Format, to: Format, img?: { iw: number; ih: number }): PhotoSettings {
  if (!img || !img.iw || !img.ih) return photo;
  const { iw, ih } = img;
  const { width: Wm, height: Hm } = FORMAT_SIZE[from];
  const { width: W, height: H } = FORMAT_SIZE[to];
  const fill = (photo.fit ?? "fill") === "fill";
  const z = photoScale(photo) / 100;
  const scm = (fill ? Math.max(Wm / iw, Hm / ih) : Math.min(Wm / iw, Hm / ih)) * z;
  const off = photoOffset(photo, { iw, ih, W: Wm, H: Hm });
  const u = 0.5 - ((off.x / 100) * Wm) / (iw * scm);
  const v = 0.5 - ((off.y / 100) * Hm) / (ih * scm);
  const sc = (fill ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih)) * z;
  let dx = (0.5 - u) * iw * sc;
  let dy = (0.5 - v) * ih * sc;
  const bg = photo.background ?? (photo.background_color ? "solid" : "blur");
  if (fill && z >= 1 && bg === "blur") {
    const mx = Math.max(0, (iw * sc - W) / 2), my = Math.max(0, (ih * sc - H) / 2);
    dx = Math.min(mx, Math.max(-mx, dx));
    dy = Math.min(my, Math.max(-my, dy));
  }
  const r = (n: number) => Math.round(n * 1000) / 1000 + 0;
  return { ...photo, offset_x: r((dx / W) * 100), offset_y: r((dy / H) * 100) };
}

export function patchPhotoForFormat(frame: Frame, format: Format, patch: Partial<PhotoSettings>): Frame {
  const motion = Object.fromEntries(Object.entries(patch).filter(([k]) => MOTION_KEYS.has(k)));
  const visual = Object.fromEntries(Object.entries(patch).filter(([k]) => !MOTION_KEYS.has(k)));
  const own = frame.format_overrides?.[format] ?? {};
  return { ...frame, photo: { ...frame.photo, ...motion }, format_overrides: {
    ...frame.format_overrides, [format]: { ...own, photo: { ...own.photo, ...visual } },
  } };
}

export function patchTextForFormat(frame: Frame, format: Format, el: "headline" | "subline", patch: Partial<TextSettings>): Frame {
  const { animation, ...visual } = patch;
  const own = frame.format_overrides?.[format] ?? {};
  return { ...frame, ...(animation !== undefined ? { [el]: { ...frame[el], animation } } : {}),
    format_overrides: { ...frame.format_overrides, [format]: { ...own, [el]: { ...own[el], ...visual } } } };
}

export function patchFrameVisual(frame: Frame, format: Format, patch: FrameVisualSettings): Frame {
  return { ...frame, format_overrides: { ...frame.format_overrides, [format]: { ...frame.format_overrides?.[format], ...patch } } };
}

export function patchLogoForFormat(project: Project, format: Format, patch: Partial<LogoSettings>): Project {
  const { positions, frame_positions, kit_stamp, enabled, format_overrides: _ignored, ...visual } = patch;
  const logo = project.logo;
  return { ...project, logo: { ...logo,
    ...(positions ? { positions } : {}), ...(frame_positions ? { frame_positions } : {}),
    ...(kit_stamp !== undefined ? { kit_stamp } : {}),
    ...(enabled !== undefined ? { enabled } : {}),
    format_overrides: { ...logo.format_overrides, [format]: { ...logo.format_overrides?.[format], ...visual } },
  } };
}

export function allFormatFrames(frames: Frame[]): Frame[] {
  return frames.flatMap((f) => [f, ...REEL_FORMATS.map((format) => frameForFormat(f, format))]);
}