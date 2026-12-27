import { describe, expect, it, vi, beforeEach } from 'vitest';
import { articleSections, assertArticleUploads, blogVisualSchema, validateBlogImage } from '@/lib/site/blog-visuals';
import { publicationDoc, publicationPost } from '@/lib/site/blog-admin';
const id = '11111111-1111-4111-8111-111111111111';
const figure = { id, source: 'guide:export', width: 1440, height: 870, alt: 'Export size settings', caption: 'Check the selected sizes.', afterHeading: 'Check sizes' };
const doc = { title: 'Review', slug: 'review', tag: 'How to', dek: 'Review the reel', seoTitle: '', content: 'Intro\n\n## Check sizes\n\nReview all sizes.', visuals: [figure] };
describe('article visuals', () => {
  it('keeps captioned visuals while stripping private notes and signed URLs from publication', () => {
    const safe = publicationDoc({ ...doc, review_notes: 'Private', visualSources: { 'guide:export': 'secret' } } as typeof doc);
    expect(safe).toEqual(doc);
    expect(publicationPost(safe, '2026-12-27')).toMatchObject({ visuals: [figure] });
  });
  it('places a figure after its matching section and retains removed-heading figures at the end', () => {
    const sections = articleSections(doc.content, [figure, { ...figure, id: 'other', afterHeading: 'Removed' }]);
    expect(sections[0]?.figures).toEqual([]);
    expect(sections[1]?.figures).toEqual([figure]);
    expect(sections[2]?.figures[0]?.id).toBe('other');
  });
  it('keeps chosen figure order without duplicating matching headings', () => {
    const sections = articleSections('## Check sizes\n\nA\n\n## Check sizes\n\nB', [figure]);
    expect(sections[0]?.figures).toEqual([figure]);
    expect(sections[1]?.figures).toEqual([]);
  });
  it.each(['https://example.com/track.png', 'javascript:alert(1)', 'upload:../secret.png', 'guide:unknown'])('rejects an arbitrary source %s', (source) => {
    expect(blogVisualSchema.safeParse({ ...figure, source }).success).toBe(false);
  });
  it('requires meaningful alternative text and valid dimensions', () => {
    expect(blogVisualSchema.safeParse({ ...figure, alt: '' }).success).toBe(false);
    expect(blogVisualSchema.safeParse({ ...figure, width: 0 }).success).toBe(false);
  });
  it('does not let another draft private upload be published', () => {
    const upload = { ...figure, source: `upload:${id}/${id}.png` };
    expect(() => assertArticleUploads([upload], id)).not.toThrow();
    expect(() => assertArticleUploads([upload], 'other')).toThrow('different draft');
  });
  it('allows only bounded raster-image uploads', () => {
    expect(() => validateBlogImage('image/png', 1000)).not.toThrow();
    expect(() => validateBlogImage('image/svg+xml', 1000)).toThrow('PNG');
    expect(() => validateBlogImage('image/png', 11 * 1024 * 1024)).toThrow('10 MB');
  });
});

const mocks = vi.hoisted(() => ({ signed: vi.fn(), from: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { storage: { from: () => ({ createSignedUrls: mocks.signed, createSignedUrl: vi.fn() }) } } }));
vi.mock('@/lib/site/reels.server', () => ({ publicClient: () => ({ from: mocks.from }) }));
import { resolveBlogVisuals } from '@/lib/site/blog-visuals.server';
beforeEach(() => { vi.clearAllMocks(); mocks.signed.mockResolvedValue({ data: [{ path: `${id}/${id}.png`, signedUrl: 'https://example.com/signed' }] }); });
describe('visual source resolution', () => {
  it('signs uploaded images for a bounded ten-minute lifetime', async () => {
    const result = await resolveBlogVisuals([{ ...figure, source: `upload:${id}/${id}.png` }]);
    expect(mocks.signed).toHaveBeenCalledWith([`${id}/${id}.png`], 600);
    expect(result[`upload:${id}/${id}.png`]).toBe('https://example.com/signed');
  });
  it('never signs unpublished reel samples', async () => {
    const chain = { select: () => chain, eq: vi.fn(() => chain), in: vi.fn(async () => ({ data: [] })) };
    mocks.from.mockReturnValue(chain);
    const result = await resolveBlogVisuals([{ ...figure, source: `reel:${id}` }]);
    expect(chain.eq).toHaveBeenCalledWith('published', true);
    expect(result[`reel:${id}`]).toBeUndefined();
    expect(mocks.signed).not.toHaveBeenCalled();
  });
});