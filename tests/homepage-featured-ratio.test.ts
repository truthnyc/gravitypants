import { describe, expect, it } from "vitest";
import { featuredVideo } from "../src/lib/site/homepage";
import type { SiteReel } from "../src/lib/site/reels";

describe("homepage selected reel ratio", () => {
  for (const format of ["916", "45", "11", "54", "169"] as const) {
    it(`preserves the selected ${format} reel format`, () => {
      const reel: SiteReel = {
        id: "chosen", brand: "NOMOS", title: "Metro", category: "Fashion & Accessories",
        format, seconds: 15, photos: 3, video: "https://example.com/reel.mp4",
        videoWebm: null, poster: null, href: null, brandSlug: null,
      };
      expect(featuredVideo("chosen", [reel], 3).format).toBe(format);
    });
  }
});