import { describe, expect, it } from 'vitest';
import { applyBrandFix, brandCheck, brandCheckSummary } from '@/lib/stillframe/brand-check';
import { frameBrandMarkers } from '@/lib/stillframe/kit-compliance';
import { applyKitToDoc } from '@/lib/stillframe/apply-kit';
import { resolveFrameData } from '@/lib/stillframe/format-settings';
import type { EditorDoc } from '@/lib/stillframe/data';
import type { Format, NamedBrandKit } from '@/lib/stillframe/types';

const formats: Format[] = ['9:16', '1:1'];
const kit: NamedBrandKit = { id: 'k', workspace_id: 'w', name: 'Kit', logo_url: 'brand-assets:w/logo.png', logo_dark_url: null, colors: ['#112233'], headline_font: 'Georgia', subline_font: null, is_default: false, created_by: null, updated_at: '', style: { headline: { weight: 700 }, colors_allowed: true, include_white: true } };
const doc = (color = '#FFFFFF'): EditorDoc => ({ project: { id: 'p', workspace_id: 'w', name: 'Reel', primary_format: '9:16', formats, custom_formats: [], pace: 'standard', logo: {}, end_card: {}, is_template: false, deleted_at: null, thumbnail_url: null, created_at: '', updated_at: '' } as never, frames: [0, 1].map(i => ({ id: `f${i}`, project_id: 'p', sort_order: i, duration_sec: 2.5, photo: { path: 'w/photo.jpg' }, headline: { text: 'Real words', font_family: 'Georgia', font_weight: 700, color }, subline: null, logo_visible: true, transition_in: { type: 'cut', speed: 'smooth' } })) as never });
const onBrand = () => { const d = applyKitToDoc(doc(), kit); return d; };

describe('export brand check', () => {
  it('flags a logo that differs from the kit, at every selected size, and fixes it', () => {
    const items = brandCheck(doc(), kit, formats).filter(i => i.kind === 'logo');
    expect(items.map(i => i.format)).toEqual(['9:16', '1:1']);
    const fixed = applyBrandFix(doc(), kit, items[0]!);
    expect(brandCheck(fixed, kit, formats).filter(i => i.kind === 'logo')).toEqual([]);
  });
  it('does not flag a logo replaced on purpose on this reel', () => {
    const d = doc(); d.project.logo = { override_dark_path: 'w/logo/own.png', path: 'w/logo/own.png' };
    expect(brandCheck(d, kit, formats).filter(i => i.kind === 'logo')).toEqual([]);
  });
  it('flags font/colour outside the kit style via kit-compliance and resets it', () => {
    const d = onBrand(); d.frames[0]!.headline = { ...d.frames[0]!.headline!, color: '#FF0000' };
    const items = brandCheck(d, kit, formats).filter(i => i.kind === 'style');
    expect(items.every(i => i.frame === 0)).toBe(true);
    expect(items.length).toBe(formats.filter(f => frameBrandMarkers(d, kit, 0, f).headline).length);
    expect(items.length).toBeGreaterThan(0);
    const fixed = applyBrandFix(d, kit, items[0]!);
    expect(brandCheck(fixed, kit, formats).filter(i => i.kind === 'style' && i.frame === 0)).toEqual([]);
  });
  it('never flags style when the kit defines none', () => {
    const d = onBrand(); d.frames[0]!.headline = { ...d.frames[0]!.headline!, color: '#FF0000' };
    expect(brandCheck(d, { ...kit, style: null }, formats).filter(i => i.kind === 'style')).toEqual([]);
  });
  it('recognizes font-only styles in export checks and restores the font without layout changes', () => {
    const d = onBrand(); d.frames[0]!.headline = { ...d.frames[0]!.headline!, font_family: 'Arial', size_px: 55 };
    const fontsOnly = { ...kit, style: null };
    const items = brandCheck(d, fontsOnly, formats).filter(i => i.kind === 'style');
    expect(items).toHaveLength(2);
    const fixed = applyBrandFix(d, fontsOnly, items[0]!);
    expect(fixed.frames[0]?.headline).toMatchObject({ font_family: 'Georgia', size_px: 55, text: 'Real words' });
    expect(fixed.frames[1]).toBe(d.frames[1]);
    expect(brandCheck(fixed, fontsOnly, formats).filter(i => i.kind === 'style')).toEqual([]);
  });
  it('flags low contrast and offers the better kit colour where that size reads it', () => {
    const d = onBrand();
    const items = brandCheck(d, kit, ['1:1'], { measure: (i) => (i === 1 ? 0.95 : 0.1) }).filter(i => i.kind === 'contrast');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ frame: 1, format: '1:1', part: 'headline', fix: { color: '#112233' } });
    const fixed = applyBrandFix(d, kit, items[0]!);
    expect(resolveFrameData(fixed.project, fixed.frames[1]!, '1:1').headline?.color).toBe('#112233');
    expect(resolveFrameData(fixed.project, fixed.frames[0]!, '1:1').headline?.color).toBe('#FFFFFF');
    expect(brandCheck(fixed, kit, ['1:1'], { measure: (i) => (i === 1 ? 0.95 : 0.1) }).filter(i => i.kind === 'contrast')).toEqual([]);
  });
  it('skips contrast for empty text', () => {
    const d = onBrand(); d.frames[1]!.headline = { ...d.frames[1]!.headline!, text: '' };
    expect(brandCheck(d, kit, ['1:1'], { measure: () => 0.95 }).filter(i => i.kind === 'contrast' && i.frame === 1)).toEqual([]);
  });
  it('reports fit-check results only for selected sizes, with no auto fix', () => {
    const fit = [{ format: '1:1', frame: 0, text: 'the subline runs off the frame' }, { format: '16:9', frame: 1, text: 'the headline overlaps the logo' }];
    const items = brandCheck(onBrand(), kit, formats, { fit }).filter(i => i.kind === 'fit');
    expect(items).toEqual([expect.objectContaining({ frame: 0, format: '1:1', part: 'subline' })]);
    expect(items[0]!.fix).toBeUndefined();
  });
  it('summarises the count', () => {
    expect(brandCheckSummary(3)).toBe('3 things to check');
    expect(brandCheckSummary(1)).toBe('1 thing to check');
  });
});
