import { describe, expect, it } from "vitest";
import { DEFAULT_HERO, HOME_STATS, featuredBrandNames, quoteAttributed } from "@/lib/site/homepage";

const quote = { quote: "It looks like our brand.", name: "", role: "", photo: null };

describe("homepage trust content", () => {
  it("never shows a quote without both a name and a company", () => {
    expect(quoteAttributed(quote)).toBe(false);
    expect(quoteAttributed({ ...quote, role: "Purl Soho" })).toBe(false);
    expect(quoteAttributed({ ...quote, name: "A. Person" })).toBe(false);
    expect(quoteAttributed({ ...quote, name: "A. Person", role: "Founder, Brand" })).toBe(true);
  });
  it("names only brands whose reels are in the strip", () => {
    expect(featuredBrandNames(["Terrain", "Beni Rugs", "Terrain", "Purl Soho"])).toEqual(["Purl Soho", "Beni Rugs", "Terrain"]);
    expect(featuredBrandNames([])).toEqual([]);
  });
  it("keeps the two stats the owner kept and drops the vague ones", () => {
    const labels = HOME_STATS.map(([, l]) => l);
    expect(labels).toContain("formats from one edit");
    expect(labels).toContain("video skills needed");
    expect(labels.join(" ")).not.toMatch(/first ad|ready-made/);
  });
  it("uses the pricing offer under the hero button", () => {
    expect(DEFAULT_HERO.note).toBe("Free first reel · No credit card · No watermark");
  });
});
