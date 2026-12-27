import type { EditorDoc } from './data';
import type { BrandKit, Format, NamedBrandKit, TextSettings } from './types';
import { applyKitToDoc, useKitLogoInDoc } from './apply-kit';
import { applyKitStyleToDoc, hasBrandTextStyle, hasKitStyle, kitSwatches } from './kit-style';
import { adaptFactor, projectForFormat, resolveFrameData } from './format-settings';

type ComplianceKit = NamedBrandKit & { default_logo_positions?: BrandKit['default_logo_positions']; logo_size_pct?: number };
export type BrandPart = 'headline' | 'subline' | 'logo';
export type BrandMarkers = Record<BrandPart, boolean>;
const empty = (): BrandMarkers => ({ headline: false, subline: false, logo: false });

/** Only kit-defined properties count; absent kit styles never produce warnings. */
export function resetFrameToBrand(doc: EditorDoc, kit: ComplianceKit, index: number, part: BrandPart): EditorDoc {
  if (part === 'logo' ? !hasKitStyle(kit.style) : !hasBrandTextStyle(kit)) return doc;
  if (part === 'logo') {
    const next = useKitLogoInDoc(doc, kit);
    const positions = { ...next.project.logo.positions, ...kit.default_logo_positions };
    const size = kit.logo_size_pct;
    const format_overrides = Object.fromEntries(Object.entries(next.project.logo.format_overrides ?? {}).map(([f, own]) => [f, { ...own, ...(size !== undefined ? { size_pct: size * adaptFactor(doc.project.primary_format, f as Format) } : {}) }]));
    const frame = doc.frames[index];
    const framePositions = { ...next.project.logo.frame_positions };
    if (frame) delete framePositions[frame.id];
    return { ...next, project: { ...next.project, logo: { ...next.project.logo, positions, frame_positions: framePositions, format_overrides, ...(size !== undefined ? { size_pct: size } : {}) } } };
  }
  const styled = applyKitStyleToDoc(applyKitToDoc(doc, kit), kit);
  const allowed = kitSwatches(kit);
  const color = (t: TextSettings | null | undefined) => t && allowed?.length && !allowed.includes((t.color ?? '#FFFFFF').toUpperCase()) ? { ...t, color: allowed[0] } : t;
  return { ...doc, frames: doc.frames.map((frame, i) => {
    const target = styled.frames[i];
    if (i !== index || !target) return frame;
    const text = color(target[part]);
    return { ...frame, [part]: text, format_overrides: Object.fromEntries(Object.entries(target.format_overrides ?? {}).map(([format, own]) => [format, { ...frame.format_overrides?.[format as Format], [part]: color(own[part]) }])) };
  }) };
}

export function frameBrandMarkers(doc: EditorDoc, kit: ComplianceKit | null | undefined, index: number, format: Format): BrandMarkers {
  if (!kit || !hasBrandTextStyle(kit)) return empty();
  const frame = doc.frames[index];
  if (!frame) return empty();
  const actual = resolveFrameData(doc.project, frame, format);
  const single = { ...doc, frames: [frame] };
  const result = empty();
  for (const part of ['headline', 'subline'] as const) {
    const expected = resetFrameToBrand(single, kit, 0, part);
    const target = expected.frames[0];
    if (!target || !actual[part]) continue;
    const want = resolveFrameData(expected.project, target, format)[part];
    const keys: (keyof TextSettings)[] = ['font_family', 'font_weight', 'size_px', 'all_caps', 'letter_spacing', 'align', 'animation', 'position', 'keep_under_headline', 'color'];
    result[part] = keys.some((key) => JSON.stringify(actual[part]?.[key] ?? null) !== JSON.stringify(want?.[key] ?? null));
  }
  const expected = resetFrameToBrand(single, kit, 0, 'logo');
  const logo = projectForFormat(doc.project, format).logo;
  const want = projectForFormat(expected.project, format).logo;
  result.logo = (kit.logo_size_pct !== undefined && Math.abs((logo.size_pct ?? 16) - (want.size_pct ?? 16)) > 0.01) || ['path', 'dark_path', 'light_path'].some((key) => (logo[key as 'path'] ?? null) !== (want[key as 'path'] ?? null))
    || Boolean(kit.default_logo_positions?.[format]) && (logo.frame_positions?.[frame.id]?.[format] ?? logo.positions?.[format] ?? kit.default_logo_positions?.[format] ?? 'top-right') !== (want.frame_positions?.[frame.id]?.[format] ?? want.positions?.[format] ?? kit.default_logo_positions?.[format] ?? 'top-right');
  return result;
}
