import type { EditorDoc } from "./data";
import type { LogoSettings, NamedBrandKit, TextSettings } from "./types";

/** Only identity changes: all visual/layout settings remain owned by the reel. */
function kitLogo(logo: LogoSettings, kit: NamedBrandKit, inherited = logo) {
  const dark = logo.override_dark_path || inherited.override_dark_path || kit.logo_url;
  const light = logo.override_light_path || inherited.override_light_path || kit.logo_dark_url;
  return { ...logo, path: dark || light || null, dark_path: dark || null, light_path: light || null };
}

function kitText<T extends TextSettings | null | undefined>(text: T, family: string | null): T {
  return text && family ? { ...text, font_family: family } : text;
}

export function applyKitToDoc(doc: EditorDoc, kit: NamedBrandKit | null): EditorDoc {
  if (!kit) return { ...doc, project: { ...doc.project, brand_kit_id: null, logo: { ...doc.project.logo, kit_stamp: null } } };
  const base = doc.project.logo;
  const logo = { ...kitLogo(base, kit), kit_stamp: kit.updated_at,
    ...(base.format_overrides ? { format_overrides: Object.fromEntries(Object.entries(base.format_overrides)
      .map(([format, own]) => [format, kitLogo(own, kit, base)])) } : {}) };
  return { ...doc, project: { ...doc.project, brand_kit_id: kit.id, logo },
    frames: doc.frames.map((frame) => ({ ...frame,
      headline: kitText(frame.headline, kit.headline_font), subline: kitText(frame.subline, kit.subline_font),
      ...(frame.format_overrides ? { format_overrides: Object.fromEntries(Object.entries(frame.format_overrides).map(([format, own]) => [format, {
        ...own,
        ...(own.headline !== undefined ? { headline: kitText(own.headline, kit.headline_font) } : {}),
        ...(own.subline !== undefined ? { subline: kitText(own.subline, kit.subline_font) } : {}),
      }])) } : {}),
    })) };
}

export function hasReelLogoOverride(doc: EditorDoc): boolean {
  return [doc.project.logo, ...Object.values(doc.project.logo.format_overrides ?? {})]
    .some((logo) => Boolean(logo.override_dark_path || logo.override_light_path));
}

/** Compare identity only, never styling. Missing kit fonts leave the existing family alone. */
export function needsKitRepair(doc: EditorDoc, kit: NamedBrandKit): boolean {
  if (hasReelLogoOverride(doc)) return false;
  const next = applyKitToDoc(doc, kit);
  const identity = (value: EditorDoc) => ({
    logos: [value.project.logo, ...Object.values(value.project.logo.format_overrides ?? {})]
      .map((logo) => [logo.path ?? null, logo.dark_path ?? null, logo.light_path ?? null]),
    fonts: value.frames.map((frame) => [frame, ...Object.values(frame.format_overrides ?? {})]
      .map((own) => [own.headline?.font_family ?? null, own.subline?.font_family ?? null])),
  });
  return JSON.stringify(identity(doc)) !== JSON.stringify(identity(next));
}

export function useKitLogoInDoc(doc: EditorDoc, kit: NamedBrandKit): EditorDoc {
  const clear = (logo: LogoSettings) => ({ ...logo, override_dark_path: null, override_light_path: null, file_name: null });
  const logo = { ...clear(doc.project.logo),
    ...(doc.project.logo.format_overrides ? { format_overrides: Object.fromEntries(Object.entries(doc.project.logo.format_overrides)
      .map(([format, own]) => [format, clear(own)])) } : {}) };
  const next = applyKitToDoc({ ...doc, project: { ...doc.project, logo } }, kit);
  return { ...next, frames: doc.frames };
}