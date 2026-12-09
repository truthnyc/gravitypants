import { describe, it, expect } from "vitest";
import { videoObject } from "@/lib/site/video-schema";
import type { SiteReel } from "@/lib/site/reels";

const reel: SiteReel = { id: "abc", brand: "B", brandSlug: null, title: "T", href: null,
  category: "Food & Drink", format: "45", videoWebm: null, seconds: 6, photos: 3, uploadDate: "2026-10-01",
  video: "https://x.supabase.co/storage/v1/object/sign/site-reels/a.mp4?token=t",
  poster: "https://x.supabase.co/storage/v1/object/sign/site-reels/a.jpg?token=t" };

describe("video schema", () => {
  it("uses permanent reel links instead of expiring signed links", () => {
    const v = videoObject(reel, "b-t");
    expect(v).not.toBeNull();
    if (!v) throw new Error("Expected a complete reel to produce video metadata");
    expect(v.contentUrl).toMatch(/\/api\/public\/reel\/abc\/video$/);
    expect(v.thumbnailUrl).toMatch(/\/api\/public\/reel\/abc\/poster$/);
    expect(v.url).toBe("https://gravitypants.com/reels/b-t");
  });
});
