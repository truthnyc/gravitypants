import { describe, expect, it } from "vitest";
import { onboardingPrefill } from "@/lib/stillframe/marketing";
describe("onboardingPrefill", () => {
  it("keeps short brand descriptions and trims names", () => {
    expect(onboardingPrefill({ brand: " Aesop ", website: "https://aesop.com", brand_description: "Botanical skincare." }, 300)).toEqual({ name: "Aesop", website: "https://aesop.com", description: "Botanical skincare." });
  });
  it("cuts long brand descriptions to the description limit", () => {
    const d = onboardingPrefill({ brand: "A", website: "https://a.com", brand_description: "word ".repeat(100) }, 50).description;
    expect(d.length).toBeLessThanOrEqual(50);
  });
});
