import { describe, expect, it } from "vitest";
import { homeBannerPhotosSchema } from "../src/lib/site/homepage";

const photos = (count: number) => Array.from({ length: count }, (_, i) => ({
  ref: `site-reels:homepage/photo-${i}.webp`, alt: `Product ${i}`,
}));

describe("homepage banner photos", () => {
  it("accepts six photos instead of requiring exactly three", () => {
    expect(homeBannerPhotosSchema.parse(photos(6))).toHaveLength(6);
  });
  it("accepts one photo after removing unwanted photos", () => {
    expect(homeBannerPhotosSchema.parse(photos(1))).toHaveLength(1);
  });
  it("rejects more than six photos", () => {
    expect(homeBannerPhotosSchema.safeParse(photos(7)).success).toBe(false);
  });
});