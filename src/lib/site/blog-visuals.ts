import { z } from 'zod';
import create from '@/assets/guide/create.webp.asset.json';
import edit from '@/assets/guide/edit.webp.asset.json';
import exportScreen from '@/assets/guide/export.webp.asset.json';
import templates from '@/assets/guide/templates.webp.asset.json';
import brand from '@/assets/guide/brand.webp.asset.json';
import share from '@/assets/guide/share.webp.asset.json';

export const BLOG_SCREENSHOTS = [
  { id: 'create', label: 'New reel from photos', url: create.url, width: 1440, height: 870 },
  { id: 'edit', label: 'Edit text and framing', url: edit.url, width: 1440, height: 870 },
  { id: 'export', label: 'Export sizes, MP4 and GIF', url: exportScreen.url, width: 1440, height: 870 },
  { id: 'templates', label: 'Website template gallery', url: templates.url, width: 1152, height: 820 },
  { id: 'brand', label: 'Brand kit fonts and logos', url: brand.url, width: 896, height: 420 },
  { id: 'share', label: 'Download and optional sharing', url: share.url, width: 1440, height: 870 },
] as const;
export const blogVisualSchema = z.object({
  id: z.string().uuid(),
  source: z.string().regex(/^(?:guide:(?:create|edit|export|templates|brand|share)|reel:[0-9a-f-]{36}|upload:[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:png|jpg|webp))$/, 'Choose a screenshot, a published reel, or upload an image.'),
  alt: z.string().trim().min(1, 'Describe the image for readers who cannot see it.').max(500),
  caption: z.string().trim().max(1000),
  afterHeading: z.string().trim().max(300),
  width: z.number().int().min(1).max(12000),
  height: z.number().int().min(1).max(12000),
});
export type BlogArticleVisual = z.infer<typeof blogVisualSchema>;
export type BlogVisualSources = Record<string, string>;
export const BLOG_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const BLOG_IMAGE_LIMIT = 10 * 1024 * 1024;
export function validateBlogImage(type: string, size: number) {
  if (!BLOG_IMAGE_TYPES.some((t) => t === type)) throw new Error('Choose a PNG, JPG or WebP image.');
  if (size > BLOG_IMAGE_LIMIT || size < 1) throw new Error('Choose an image under 10 MB.');
}
export function assertArticleUploads(visuals: BlogArticleVisual[], articleId: string) {
  if (visuals.some((v) => v.source.startsWith('upload:') && !v.source.startsWith(`upload:${articleId}/`)))
    throw new Error('An uploaded image belongs to a different draft. Upload it to this article instead.');
}
/** Figures belong to a heading section; unknown/removed headings fall back to the article end. */
export function articleSections(content: string, visuals: BlogArticleVisual[]) {
  const parts = content.split(/(?=^##\s+)/m).filter(Boolean);
  const placed = new Set<string>();
  const sections = parts.map((markdown, index) => {
    const heading = markdown.match(/^##[^\S\n]+([^\n]+)$/m)?.[1]?.trim() ?? '';
    const figures = visuals.filter((v) => !placed.has(v.id) && (v.afterHeading ? v.afterHeading === heading : index === 0));
    figures.forEach((v) => placed.add(v.id));
    return { markdown, figures };
  });
  const remaining = visuals.filter((v) => !placed.has(v.id));
  if (remaining.length) sections.push({ markdown: '', figures: remaining });
  return sections;
}