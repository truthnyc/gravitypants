import { describe, it, expect } from "vitest";
import { videoSitemapXml, watchPages } from "@/lib/site/video-sitemap";
import type { SiteReel } from "@/lib/site/reels";
const reel: SiteReel = { id: "r1", brand: "French Bloom", brandSlug: null, title: "Spritz", href: null, category: "Food & Drink", format: "45", videoWebm: null, video: "https://x.co/storage/v1/object/sign/a.mp4?token=t", poster: "https://x.co/storage/v1/object/sign/a.jpg?token=t", uploadDate: "2026-10-01", seconds: 12, photos: 6, description: "Bubbles & fizz" };
describe("video sitemap", () => {
  it("uses permanent reel links, never expiring signed links", () => {
    const pages = watchPages([reel]);
    expect(pages.map(page => page.path)).toEqual(["/reels/french-bloom-spritz"]);
    const xml = videoSitemapXml("https://gravitypants.com", pages);
    expect(xml).toContain("<video:content_loc>https://gravitypants.com/api/public/reel/r1/video</video:content_loc>");
    expect(xml).toContain("<video:thumbnail_loc>https://gravitypants.com/api/public/reel/r1/poster</video:thumbnail_loc>");
    expect(xml).not.toContain("token=");
    expect(xml).toContain("Bubbles &amp; fizz");
  });
  it("leaves out reels without required public video metadata", () => {
    const { uploadDate: _uploadDate, ...undated } = reel;
    const pages = watchPages([{ ...reel, video: "" }, { ...reel, poster: null }, undated]);
    expect(pages).toEqual([]);
    expect(videoSitemapXml("https://gravitypants.com", pages)).not.toContain("<url>");
  });
  it("creates no watch pages when there are no published reels", () => {
    expect(videoSitemapXml("https://gravitypants.com", watchPages([]))).not.toContain("<url>");
  });
});
