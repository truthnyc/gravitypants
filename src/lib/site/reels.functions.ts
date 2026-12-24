import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { REEL_PREFIX, previewPosterPath, type SiteReel } from "./reels";
import { directoryToSiteReel, mergeShowcase, showcaseEligible } from "./featured-reels";

// Public media links last an hour, so an unpublished or hidden reel stops being viewable soon after.
const PUBLIC_LINK_SECONDS = 60 * 60;

/** Public: published brand reels in order, with uploaded files turned into viewable links. */
export const listSiteReels = createServerFn({ method: "GET" }).handler(async (): Promise<SiteReel[]> => {
  const { publicClient } = await import("./reels.server");
  const db = publicClient();
  // The three reads are independent, so they run side by side: the page waits for the slowest, not the sum.
  const client = featuredDirectoryReels().catch((e) => { console.error("featured directory reels failed", e); return []; });
  const brandList = Promise.resolve(db.from("directory_brands").select("id, name, slug")).then((r) => r.data ?? [], () => []);
  const { data, error } = await db
    .from("site_reels")
    .select("id, brand, brand_id, sort_order, created_at, title, display_title, description, href, category, format, seconds, photos, video_url, video_webm_url, poster_url, preview_url")
    .eq("published", true)
    .order("sort_order")
    .order("created_at");
  if (error || !data) return [];
  const paths = data
    .flatMap((r) => [r.video_url, r.video_webm_url, r.poster_url, r.preview_url, r.preview_url && previewPosterPath(r.preview_url)])
    .filter((u): u is string => !!u && u.startsWith(REEL_PREFIX))
    .map((u) => u.slice(REEL_PREFIX.length));
  const signed = new Map<string, string>();
  if (paths.length) {
    // Bucket is private with no public read; sign only paths of published rows, server-side.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: s } = await supabaseAdmin.storage.from("site-reels").createSignedUrls(paths, PUBLIC_LINK_SECONDS);
    for (const x of s ?? []) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl);
  }
  const resolve = (u: string | null) => (u && u.startsWith(REEL_PREFIX) ? signed.get(u.slice(REEL_PREFIX.length)) ?? null : u);
  const slugs = new Map<string, string>();
  const byId = new Map<string, string>();
  // Directory is optional; without it the brand name is slugified instead.
  for (const b of await brandList) { slugs.set((b.name ?? "").toLowerCase(), b.slug as string); byId.set(b.id as string, b.slug as string); }
  const studio = data
    .map((r) => ({ order: Number(r.sort_order), created: r.created_at as string, reel: {
      id: r.id,
      brand: r.brand,
      brandSlug: (r.brand_id ? byId.get(r.brand_id) : undefined) ?? slugs.get(r.brand.toLowerCase()) ?? null,
      title: r.title,
      displayTitle: (r as { display_title?: string | null }).display_title ?? null,
      description: r.description,
      href: r.href,
      category: r.category as SiteReel["category"],
      format: r.format as SiteReel["format"],
      seconds: Number(r.seconds),
      photos: r.photos,
      video: resolve(r.video_url) ?? "",
      videoWebm: resolve(r.video_webm_url),
      poster: resolve(r.poster_url),
      preview: resolve(r.preview_url),
      previewPoster: r.preview_url ? resolve(previewPosterPath(r.preview_url)) : null,
      source: "studio" as const,
      uploadDate: r.created_at as string,
    } as SiteReel }))
    .filter((x) => x.reel.video);
  return mergeShowcase(studio, await client);
});

/** Live Directory reels staff featured on Showcase/Examples, limited to brands still visible (plan or grace). */
async function featuredDirectoryReels() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  const { data: rows } = await sb.from("directory_reels")
    .select("id, ad_id, brand_id, status, in_showcase, title, display_title, description, formats, video_url, poster_url, preview_url, showcase_order, created_at, directory_brands(id, name, slug, category, website_url)")
    .eq("in_showcase", true).eq("status", "live");
  if (!rows?.length) return [];
  // One question for every brand at once; asking brand by brand made the page wait several seconds.
  const brandIds = [...new Set<string>(rows.map((r: any) => r.brand_id))]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const { data: shown, error: shownError } = await sb.rpc("brands_visible", { _brands: brandIds });
  if (shownError) throw new Error(shownError.message);
  const visible = new Set<string>(shown ?? []);
  const keep = rows.filter((r: any) => showcaseEligible(r, visible) && r.directory_brands); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!keep.length) return [];
  const adIds = keep.map((r: any) => r.ad_id); // eslint-disable-line @typescript-eslint/no-explicit-any
  const P = "media:";
  const paths = keep.flatMap((r: any) => [r.video_url, r.poster_url]).filter((p: string | null) => p?.startsWith(P)).map((p: string) => p.slice(P.length)); // eslint-disable-line @typescript-eslint/no-explicit-any
  // Preview clips of Directory reels live with the site's own files, so they never count against a brand's storage.
  const previewPaths = keep.flatMap((r: any) => [r.preview_url, r.preview_url && previewPosterPath(r.preview_url)]).filter((p: string | null) => p?.startsWith(REEL_PREFIX)).map((p: string) => p.slice(REEL_PREFIX.length)); // eslint-disable-line @typescript-eslint/no-explicit-any
  const [{ data: frames }, { data: mediaLinks }, { data: previewLinks }] = await Promise.all([
    sb.from("frames").select("project_id, duration_sec").in("project_id", adIds),
    paths.length ? sb.storage.from("media").createSignedUrls(paths, PUBLIC_LINK_SECONDS) : { data: [] },
    previewPaths.length ? sb.storage.from("site-reels").createSignedUrls(previewPaths, PUBLIC_LINK_SECONDS) : { data: [] },
  ]);
  const len = new Map<string, { sec: number; n: number }>();
  for (const f of frames ?? []) { const v = len.get(f.project_id) ?? { sec: 0, n: 0 }; v.sec += Number(f.duration_sec); v.n += 1; len.set(f.project_id, v); }
  const signed = new Map<string, string>();
  for (const x of mediaLinks ?? []) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl);
  const res = (u: string | null) => (u?.startsWith(P) ? signed.get(u.slice(P.length)) ?? null : u);
  const previews = new Map<string, string>();
  for (const x of previewLinks ?? []) if (x.path && x.signedUrl) previews.set(x.path, x.signedUrl);
  const prev = (u: string | null) => (u?.startsWith(REEL_PREFIX) ? previews.get(u.slice(REEL_PREFIX.length)) ?? null : null);
  return keep.flatMap((r: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const l = len.get(r.ad_id) ?? { sec: 0, n: 0 };
    const reel = directoryToSiteReel({ ...r, brand: r.directory_brands, video: res(r.video_url), poster: res(r.poster_url), preview: prev(r.preview_url), previewPoster: r.preview_url ? prev(previewPosterPath(r.preview_url)) : null, seconds: Math.round(l.sec * 10) / 10, photos: l.n });
    return reel ? [{ reel: { ...reel, uploadDate: r.created_at as string }, order: Number(r.showcase_order ?? 0), created: r.created_at as string }] : [];
  });
}

const requestSchema = z.object({
  name: z.string().trim().min(1, "Please add your name.").max(200),
  email: z.string().trim().email("Please enter a valid email.").max(320),
  brand: z.string().trim().min(1, "Please add your brand.").max(200),
  website: z.string().trim().max(500).optional().default(""),
  message: z.string().trim().max(5000).optional().default(""),
  company: z.string().optional().default(""), // honeypot, left empty by people
});

/** Public: a brand asks for a reel. Saves the request and emails help@gravitypants.com. */
export const submitBrandRequest = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => requestSchema.parse(d))
  .handler(async ({ data }): Promise<{ ok: true } | { error: string }> => {
    if (data.company) return { ok: true };
    const { allowBrandRequest } = await import('@/lib/directory/application-limit.server');
    if (!await allowBrandRequest()) return { error: 'Too many submissions. Please try again in an hour.' };
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from("brand_requests").insert({
      name: data.name,
      email: data.email,
      brand: data.brand,
      website: data.website || null,
      message: data.message || null,
      status: 'pending',
    });
    if (error) return { error: "We couldn't send your message. Please try again." };
    try {
      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
      await sendTemplateEmail("brand-request", "help@gravitypants.com", {
        templateData: { name: data.name, email: data.email, brand: data.brand, website: data.website, message: data.message },
        idempotencyKey: `brand-request-${data.email}-${Date.now()}`,
        replyTo: data.email,
      });
    } catch (e) {
      console.error("brand request email failed", e); // request is saved
    }
    return { ok: true };
  });
