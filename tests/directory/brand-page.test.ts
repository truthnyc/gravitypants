import { describe, expect, it } from "vitest";
import { pickPrimaryReel, relatedBrandReason, relatedLabel, showBrandConceptNotice } from "../../src/lib/directory/brand-page";

describe("Aimanté brand page rules", () => {
  it("labels related brands with their own category, never a mood", () => {
    expect(relatedLabel({ category: "Home & Living" })).toBe("Home & Living");
    expect(relatedLabel({ category: undefined })).toBe("");
  });
  it("shows the notice only for non-affiliated brands", () => {
    expect(showBrandConceptNotice(false)).toBe(true);
    expect(showBrandConceptNotice(true)).toBe(false);
    expect(showBrandConceptNotice(undefined)).toBe(false);
  });
  it("includes brands sharing a mood across categories", () => {
    expect(relatedBrandReason({ category: "Fashion", moods: ["cozy"] }, { category: "Home", moods: ["cozy"] })).toBe("cozy");
  });
  it("includes shared categories but excludes unrelated brands", () => {
    expect(relatedBrandReason({ category: "Fashion", moods: [] }, { category: "Fashion", moods: [] })).toBe("Fashion");
    expect(relatedBrandReason({ category: "Fashion", moods: [] }, { category: "Home", moods: [] })).toBeNull();
  });
});
import { pickDiscoverBrands } from "../../src/lib/directory/brand-page";
describe("Discover more brands", () => {
  const cur = { slug: "caffe", category: "Food & Drink", moods: ["timeless", "fresh", "luxurious"] };
  const b = (slug: string, category: string, moods: string[]) => ({ slug, category, moods });
  it("ranks by shared moods, then same category, then fills", () => {
    const out = pickDiscoverBrands(cur, [
      b("caffe", "Food & Drink", ["timeless"]), b("aesop", "Beauty", []), b("one", "Home", ["fresh"]),
      b("two", "Home", ["fresh", "timeless"]), b("tie", "Food & Drink", ["fresh"]), b("food", "Food & Drink", []),
    ], 4, () => 0.5);
    expect(out.map((x) => x.slug)).toEqual(["two", "tie", "one", "food"]);
  });
  it("shows six brands by default", () => {
    const many = Array.from({ length: 9 }, (_, i) => b(`b${i}`, "Home", []));
    expect(pickDiscoverBrands(cur, many).length).toBe(6);
  });
});

describe("Related brand primary live reel", () => {
  it("prioritizes showcase/featured status over newer unfeatured reels", () => {
    expect(pickPrimaryReel([
      { id: "new", featured: false, publishedAt: "2026-12-06T18:00:00Z" },
      { id: "showcase", featured: true, publishedAt: "2026-11-01T12:00:00Z" },
    ])?.id).toBe("showcase");
  });
  it("uses the newest publish date within the same featured status", () => {
    expect(pickPrimaryReel([
      { id: "old", featured: true, publishedAt: "2026-11-01T12:00:00Z" },
      { id: "latest", featured: true, publishedAt: "2026-12-06T18:00:00Z" },
      { id: "undated", featured: true, publishedAt: null },
    ])?.id).toBe("latest");
  });
  it("returns no primary reel when a brand has no live reels", () => {
    expect(pickPrimaryReel([])).toBeNull();
  });
});
