import { describe, expect, it } from 'vitest';
import { frameBrandMarkers, resetFrameToBrand } from '@/lib/stillframe/kit-compliance';
import { applyKitStyleToDoc } from '@/lib/stillframe/kit-style';
import { applyKitToDoc } from '@/lib/stillframe/apply-kit';
import { frameForFormat } from '@/lib/stillframe/format-settings';
import type { EditorDoc } from '@/lib/stillframe/data';
import type { Format, NamedBrandKit } from '@/lib/stillframe/types';

const formats: Format[] = ['9:16', '4:5', '1:1', '5:4', '16:9'];
const kit: NamedBrandKit = { id: 'k', workspace_id: 'w', name: 'Kit', logo_url: 'brand-assets:w/logo.png', logo_dark_url: null, colors: ['#112233'], headline_font: 'Georgia', subline_font: null, is_default: false, created_by: null, updated_at: '', style: { headline: { weight: 700, size: 'm', align: 'left', animation: 'rise' }, positions: { '1:1': 'top-left' }, colors_allowed: true } };
const doc = (): EditorDoc => ({ project: { id: 'p', workspace_id: 'w', name: 'Reel', primary_format: '9:16', formats, custom_formats: formats, pace: 'standard', logo: {}, end_card: {}, is_template: false, deleted_at: null, thumbnail_url: null, created_at: '', updated_at: '' }, frames: [0,1].map(i => ({ id: `f${i}`, project_id: 'p', sort_order: i, duration_sec: 2.5, photo: { path: 'w/photo.jpg' }, headline: { text: 'Real words', font_family: 'Arial', size_px: 55, color: '#112233' }, subline: null, logo_visible: true, transition_in: { type: 'cut', speed: 'smooth' }, format_overrides: Object.fromEntries(formats.map(format => [format, { headline: { size_px: 55 }, photo: { fit: 'fit' } }])) })) });

describe('kit compliance in Edit', () => {
  it('never marks or resets kits without a defined style', () => {
    const d = doc(); const noStyle = { ...kit, headline_font: null, style: null };
    expect(frameBrandMarkers(d, noStyle, 0, '1:1')).toEqual({ headline: false, subline: false, logo: false });
    expect(resetFrameToBrand(d, noStyle, 0, 'headline')).toBe(d);
    expect(frameBrandMarkers(d, { ...noStyle, style: {} }, 0, '1:1').headline).toBe(false);
  });
  it('recognizes font-only kits and restores headline fonts without adding layout settings', () => {
    const d = doc(); const fontsOnly = { ...kit, style: null };
    expect(frameBrandMarkers(d, fontsOnly, 0, '1:1').headline).toBe(true);
    const reset = resetFrameToBrand(d, fontsOnly, 0, 'headline');
    for (const format of formats) {
      expect(frameBrandMarkers(reset, fontsOnly, 0, format).headline).toBe(false);
      expect(frameForFormat(reset.frames[0]!, format).headline?.font_family).toBe('Georgia');
      expect(frameForFormat(reset.frames[0]!, format).headline?.size_px).toBe(55);
    }
    expect(reset.frames[0]?.headline?.text).toBe('Real words');
    expect(reset.frames[1]).toBe(d.frames[1]);
    expect(reset.project).toBe(d.project);
    expect(reset.frames[0]?.format_overrides?.['1:1']?.photo).toEqual(d.frames[0]?.format_overrides?.['1:1']?.photo);
  });
  it('restores a font-only subline without changing the headline or other frames', () => {
    const d = doc(); const first = d.frames[0]!;
    first.subline = { text: 'Subline words', font_family: 'Arial', size_px: 30 };
    first.format_overrides = { ...first.format_overrides, '1:1': { subline: { font_family: 'Arial', size_px: 25 } } };
    const fontsOnly = { ...kit, headline_font: null, subline_font: 'Inter', style: null };
    expect(frameBrandMarkers(d, fontsOnly, 0, '1:1').subline).toBe(true);
    const reset = resetFrameToBrand(d, fontsOnly, 0, 'subline');
    expect(reset.frames[0]?.subline).toEqual({ text: 'Subline words', font_family: 'Inter', size_px: 30 });
    expect(reset.frames[0]?.format_overrides?.['1:1']?.subline).toEqual({ font_family: 'Inter', size_px: 25 });
    expect(reset.frames[0]?.headline).toBe(first.headline);
    expect(reset.frames[1]).toBe(d.frames[1]);
    expect(frameBrandMarkers(reset, fontsOnly, 0, '1:1').subline).toBe(false);
  });
  it('detects per-size departures and resets only the selected text at every size', () => {
    const d = doc(); const reset = resetFrameToBrand(d, kit, 0, 'headline');
    expect(frameBrandMarkers(d, kit, 0, '1:1').headline).toBe(true);
    for (const format of formats) {
      expect(frameBrandMarkers(reset, kit, 0, format).headline).toBe(false);
      const first = reset.frames[0];
      if (!first) throw new Error('Missing reset frame');
      expect(frameForFormat(first, format).headline?.font_family).toBe('Georgia');
    }
    expect(reset.frames[1]).toBe(d.frames[1]);
    expect(reset.frames[0]?.photo).toEqual(d.frames[0]?.photo);
    expect(reset.frames[0]?.headline?.text).toBe('Real words');
    expect(reset.project).toBe(d.project);
    expect(reset.frames[0]?.format_overrides?.['1:1']?.photo).toEqual({ fit: 'fit' });
  });
  it('only checks properties the kit defines, including allowed colours', () => {
    const d = applyKitStyleToDoc(applyKitToDoc(doc(), kit), kit);
    expect(frameBrandMarkers(d, kit, 0, '1:1').headline).toBe(false);
    const f = d.frames[0]; if (!f) throw new Error('Missing test frame');
    f.headline = { ...f.headline, line_height: 1.8, max_width_pct: 50 };
    expect(frameBrandMarkers(d, kit, 0, '1:1').headline).toBe(false);
    f.format_overrides = { ...f.format_overrides, '1:1': { ...f.format_overrides?.['1:1'], headline: { ...f.format_overrides?.['1:1']?.headline, color: '#FF0000' } } };
    expect(frameBrandMarkers(d, kit, 0, '1:1').headline).toBe(true);
    expect(frameBrandMarkers(resetFrameToBrand(d, kit, 0, 'headline'), kit, 0, '1:1').headline).toBe(false);
  });
  it('resets a kit-defined logo size while keeping unrelated logo settings', () => {
    const d = doc(); const sized = { ...kit, logo_size_pct: 16 };
    d.project.logo = { size_pct: 40, opacity: 'soft', positions: { '1:1': 'bottom-right' } };
    expect(frameBrandMarkers(d, sized, 0, '1:1').logo).toBe(true);
    const reset = resetFrameToBrand(d, sized, 0, 'logo');
    expect(reset.project.logo.size_pct).toBe(16);
    expect(reset.project.logo.opacity).toBe('soft');
    expect(reset.project.logo.positions?.['1:1']).toBe('bottom-right');
    expect(frameBrandMarkers(reset, sized, 0, '1:1').logo).toBe(false);
  });
  it('resetting a replaced logo restores the kit without changing text', () => {
    const d = doc(); d.project.logo = { path: 'w/custom.png', override_dark_path: 'w/custom.png', format_overrides: { '1:1': { path: 'w/custom.png', override_dark_path: 'w/custom.png', size_pct: 22 } } };
    expect(frameBrandMarkers(d, kit, 0, '1:1').logo).toBe(true);
    const reset = resetFrameToBrand(d, kit, 0, 'logo');
    expect(frameBrandMarkers(reset, kit, 0, '1:1').logo).toBe(false);
    expect(reset.project.logo.format_overrides?.['1:1']?.size_pct).toBe(22);
    expect(reset.frames).toBe(d.frames);
  });
});
