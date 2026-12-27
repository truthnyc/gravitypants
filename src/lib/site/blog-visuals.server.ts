import { BLOG_SCREENSHOTS, type BlogArticleVisual, type BlogVisualSources } from './blog-visuals';
import { publicClient } from './reels.server';

/** Called only after staff authorization or after reading a public publication snapshot. */
export async function resolveBlogVisuals(visuals: BlogArticleVisual[]): Promise<BlogVisualSources> {
  const sources: BlogVisualSources = {};
  for (const s of BLOG_SCREENSHOTS) sources[`guide:${s.id}`] = s.url;
  if (!visuals.length) return sources;
  if (visuals.every((v) => v.source.startsWith('guide:'))) return sources;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const uploads = visuals.filter((v) => v.source.startsWith('upload:')).map((v) => v.source.slice(7));
  if (uploads.length) {
    const { data } = await supabaseAdmin.storage.from('blog-visuals').createSignedUrls(uploads, 600);
    for (const x of data ?? []) if (x.path && x.signedUrl) sources[`upload:${x.path}`] = x.signedUrl;
  }
  const ids = visuals.filter((v) => v.source.startsWith('reel:')).map((v) => v.source.slice(5));
  if (ids.length) {
    // Publishable reads enforce visitor visibility before any file is signed.
    const db = publicClient();
    const { data } = await db.from('site_reels').select('id,poster_url').eq('published', true).in('id', ids);
    for (const r of data ?? []) {
      const path = r.poster_url;
      if (path?.startsWith('site-reels:')) {
        const { data: link } = await supabaseAdmin.storage.from('site-reels').createSignedUrl(path.slice(11), 600);
        if (link?.signedUrl) sources[`reel:${r.id}`] = link.signedUrl;
      } else if (path?.startsWith('/__l5e/assets-v1/') || path?.startsWith('https://')) sources[`reel:${r.id}`] = path;
    }
  }
  return sources;
}