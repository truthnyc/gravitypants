import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
import { presetMainSize } from '@/lib/stillframe/new-reel';
import { framePayloadFromPhoto, styleNewFrame, type EditorDoc } from '@/lib/stillframe/data';
import { styleNewText } from '@/lib/stillframe/kit-style';
import { setFrameText, rawTextAt } from '@/lib/stillframe/frame-text';
import type { Frame, NamedBrandKit } from '@/lib/stillframe/types';

const row = (kit: string | null, f: string, at: string, deleted: string | null = null) => ({ brand_kit_id: kit, primary_format: f as never, created_at: at, deleted_at: deleted });
const kit: NamedBrandKit = { id: 'k', workspace_id: 'w', name: 'Kit', logo_url: null, logo_dark_url: null, colors: ['#112233'], headline_font: 'Georgia', subline_font: null, is_default: true, created_by: null, updated_at: '', style: { headline: { weight: 800, all_caps: true, align: 'left' }, subline: { weight: 300, all_caps: true }, positions: { '1:1': 'bottom-left' } } };
const photo = { assetId: 'a', path: 'w/photo/a.jpg', url: null, width: 1, height: 1, name: 'a.jpg' };

describe('new reel main size preset', () => {
  it('uses the last reel made with the chosen kit', () => {
    expect(presetMainSize('k', [row('k', '4:5', '2026-01-01'), row('k', '1:1', '2026-03-01'), row('x', '16:9', '2026-04-01')])).toBe('1:1');
  });
  it('falls back to the kit\'s most used size when it has no current reels', () => {
    expect(presetMainSize('k', [row('k', '4:5', '2026-01-01', 'gone'), row('k', '4:5', '2026-01-02', 'gone'), row('k', '1:1', '2026-03-01', 'gone')])).toBe('4:5');
  });
  it('falls back to 9:16 when the kit has never been used', () => {
    expect(presetMainSize('k', [row('x', '1:1', '2026-01-01')])).toBe('9:16');
    expect(presetMainSize(null, [])).toBe('9:16');
  });
  it('treats "no kit" as its own history', () => {
    expect(presetMainSize(null, [row(null, '5:4', '2026-01-01'), row('k', '1:1', '2026-02-01')])).toBe('5:4');
  });
});

describe('kit style on reels started from photos', () => {
  it('new frames store no placeholder text and take the kit style at the chosen size', () => {
    const first = styleNewFrame(framePayloadFromPhoto(photo, 0), kit, '1:1', 0) as unknown as Frame;
    expect(first.headline?.text).toBe('');
    expect(first.headline).toMatchObject({ font_weight: 800, all_caps: true, align: 'left', position: 'bottom-left' });
    expect(styleNewFrame(framePayloadFromPhoto(photo, 1), kit, '1:1', 1).headline).toBeNull();
  });
  const doc = (): EditorDoc => ({ project: { id: 'p', primary_format: '1:1', formats: ['1:1'], custom_formats: [], template_id: null, pace: 'standard', logo: {} } as never,
    frames: [0, 1].map((i) => ({ id: `f${i}`, sort_order: i, headline: i === 0 ? { text: '', size_px: 108 } : null, subline: null, format_overrides: {} })) as never });
  it('styles a headline or subline the first time it gets words, without Apply style', () => {
    const prev = doc();
    const typed = { ...prev, frames: prev.frames.map((f, i) => i === 1 ? setFrameText({ ...f, subline: { text: '', size_px: 48, font_weight: 400 } }, '1:1', '1:1', 'subline', 'Hello') : f) };
    const out = styleNewText(prev, typed, kit);
    expect(out.frames[1]?.subline).toMatchObject({ font_weight: 300, all_caps: true });
    expect(rawTextAt(out.frames[1]!, '1:1', 'subline')).toBe('Hello');
    expect(out.frames[0]).toBe(typed.frames[0]);
  });
  it('applies saved fonts when new text is added without optional style settings', () => {
    const prev = doc();
    const typed = { ...prev, frames: prev.frames.map((f, i) => i === 1 ? setFrameText({ ...f, subline: { text: '', font_family: 'Arial', size_px: 48 } }, '1:1', '1:1', 'subline', 'Hello') : f) };
    const out = styleNewText(prev, typed, { ...kit, subline_font: 'Inter', style: null });
    expect(out.frames[1]?.subline).toMatchObject({ font_family: 'Inter', size_px: 48 });
    expect(rawTextAt(out.frames[1]!, '1:1', 'subline')).toBe('Hello');
    expect(out.frames[0]).toBe(typed.frames[0]);
    expect(out.project).toBe(typed.project);
  });
  it('leaves template reels, kits without fonts or settings and already-worded text alone', () => {
    const prev = doc();
    const typed = { ...prev, frames: prev.frames.map((f, i) => i === 0 ? setFrameText(f, '1:1', '1:1', 'headline', 'Hi') : f) };
    expect(styleNewText(prev, { ...typed, project: { ...typed.project, template_id: 't' } }, kit).frames[0]).toBe(typed.frames[0]);
    expect(styleNewText(prev, typed, { ...kit, headline_font: null, style: null })).toBe(typed);
    const more = { ...typed, frames: typed.frames.map((f, i) => i === 0 ? setFrameText(f, '1:1', '1:1', 'headline', 'Hi there') : f) };
    expect(styleNewText(typed, more, kit)).toBe(more);
  });
});
