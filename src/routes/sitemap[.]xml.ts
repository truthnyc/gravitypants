import { createFileRoute } from "@tanstack/react-router";
import { POSTS } from "@/lib/site/blog";
import { SITE_ORIGIN } from "@/lib/site/seo";
import { AIMANTE_ORIGIN, siteForUrl } from "@/lib/site/brand-site";
import { listPublicBrands } from "@/lib/directory/directory.functions";

/** Public website pages only — the signed-in app under /app is never listed. */
/** lastmod = the date that page last really changed. Update it when you edit the page. */
const PAGES: { path: string; priority: string; changefreq: string; lastmod: string }[] = [
  { path: "/", priority: "1.0", changefreq: "weekly", lastmod: "2026-12-19" },
  { path: "/how-it-works", priority: "0.9", changefreq: "monthly", lastmod: "2026-12-19" },
  { path: "/meta-ads", priority: "0.7", changefreq: "monthly", lastmod: "2026-12-08" },
  { path: "/google-ads", priority: "0.7", changefreq: "monthly", lastmod: "2026-12-19" },
  { path: "/features", priority: "0.9", changefreq: "monthly", lastmod: "2026-12-19" },
  { path: "/examples", priority: "0.9", changefreq: "weekly", lastmod: "2026-09-30" },
  { path: "/showcase", priority: "0.8", changefreq: "weekly", lastmod: "2026-09-30" },
  // Directory intentionally not listed yet — the public Directory is not part of the marketing site.
  { path: "/contact", priority: "0.6", changefreq: "monthly", lastmod: "2026-09-30" },
  { path: "/pricing", priority: "0.9", changefreq: "monthly", lastmod: "2026-12-19" },
  { path: "/about", priority: "0.6", changefreq: "yearly", lastmod: "2026-09-30" },
  { path: "/blog", priority: "0.7", changefreq: "weekly", lastmod: "2026-09-30" },
  { path: "/help", priority: "0.6", changefreq: "monthly", lastmod: "2026-12-19" },
  { path: "/photo-to-video", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/product-video-maker", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/instagram-reels-from-photos", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/tiktok-video-from-photos", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/shopify-product-videos", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/etsy-listing-videos", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/gif-for-email", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/html5-ads", priority: "0.7", changefreq: "monthly", lastmod: "2026-12-19" },
  { path: "/video-ads-for-small-business", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/for/jewelry", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/for/home-decor", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/for/fashion", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/for/food-and-drink", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/for/beauty-and-fragrance", priority: "0.7", changefreq: "monthly", lastmod: "2026-10-31" },
  { path: "/privacy", priority: "0.3", changefreq: "yearly", lastmod: "2026-09-30" },
  { path: "/terms", priority: "0.3", changefreq: "yearly", lastmod: "2026-09-30" },
];

function isoDate(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (siteForUrl(new URL(request.url)) === "aimante") return xml(await aimanteEntries());
        // Directory pages intentionally not listed yet — the public Directory is not part of the marketing site.
        const { publishedBlogSitemap } = await import("@/lib/site/blog.server");
        const publishedArticles = await publishedBlogSitemap();
        const entries = [
          ...PAGES.map(page => ({ loc: `${SITE_ORIGIN}${page.path}`, lastmod: page.lastmod, changefreq: page.changefreq, priority: page.priority })),
          ...publishedArticles.map(post => ({ loc: `${SITE_ORIGIN}/blog/${post.slug}`, lastmod: post.date, changefreq: "monthly", priority: "0.5" })),
          ...POSTS.map(post => ({ loc: `${SITE_ORIGIN}/blog/${post.slug}`, lastmod: isoDate(post.date), changefreq: "yearly", priority: "0.5" })),
        ];
        // Each reel's video is listed once, on its own watch page; galleries carry no video entries.
        const { watchPages, watchReels } = await import("@/lib/site/video-sitemap");
        const watch = watchPages(await watchReels());
        const latest = watch.map((w) => w.lastmod).sort().at(-1) ?? "";
        return xml([
          ...entries,
          { loc: `${SITE_ORIGIN}/reels`, lastmod: latest, changefreq: "weekly", priority: "0.7" },
          ...watch.map((w) => ({ loc: `${SITE_ORIGIN}${w.path}`, lastmod: w.lastmod, changefreq: "monthly", priority: "0.6", video: w.video })),
        ]);
      },
    },
  },
});

type Entry = { loc: string; lastmod: string; changefreq: string; priority: string; video?: string | undefined };

/** aimante.co lists only its own pages: home, About, List your brand, every category and brand. */
async function aimanteEntries(): Promise<Entry[]> {
  const { listingStats, MIN_LISTING_BRANDS } = await import("@/lib/directory/listing-stats.server");
  const { publishedGuides } = await import("@/lib/directory/guides.server");
  const [brands, listings, guides] = await Promise.all([listPublicBrands(), listingStats(), publishedGuides()]);
  // Category and mood pages need at least MIN_LISTING_BRANDS brands; thinner ones carry noindex instead.
  const shown = listings.filter((l) => l.brands >= MIN_LISTING_BRANDS);
  return [
    { loc: `${AIMANTE_ORIGIN}/`, lastmod: "", changefreq: "daily", priority: "1.0" },
    { loc: `${AIMANTE_ORIGIN}/about`, lastmod: "2026-10-07", changefreq: "yearly", priority: "0.5" },
    { loc: `${AIMANTE_ORIGIN}/join`, lastmod: "2026-10-07", changefreq: "monthly", priority: "0.6" },
    { loc: `${AIMANTE_ORIGIN}/brands`, lastmod: "2026-11-22", changefreq: "weekly", priority: "0.7" },
    ...(guides.length ? [{ loc: `${AIMANTE_ORIGIN}/guides`, lastmod: isoDate(guides[0]!.updated_at), changefreq: "weekly", priority: "0.6" }] : []),
    ...guides.map((g) => ({ loc: `${AIMANTE_ORIGIN}/guides/${g.slug}`, lastmod: isoDate(g.updated_at), changefreq: "monthly", priority: "0.6" })),
    ...shown.map((l) => ({ loc: `${AIMANTE_ORIGIN}/${l.kind === "category" ? "c" : "mood"}/${encodeURIComponent(l.slug)}`, lastmod: l.lastmod, changefreq: "weekly", priority: l.kind === "category" ? "0.7" : "0.6" })),
    ...brands.map((b) => ({ loc: `${AIMANTE_ORIGIN}/b/${b.slug}`, lastmod: isoDate(b.updated_at), changefreq: "weekly", priority: "0.8" })),
  ];
}

function xml(entries: Entry[]) {
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n${entries
          .map(e => `  <url>\n    <loc>${e.loc}</loc>\n${e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>\n` : ""}    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n${e.video ? `${e.video}\n` : ""}  </url>`)
          .join("\n")}\n</urlset>\n`;
        return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600", vary: "host" } });
}
