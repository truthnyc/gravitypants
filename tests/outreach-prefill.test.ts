import { describe, expect, it } from "vitest";
import { onboardingPrefill } from "@/lib/stillframe/marketing";
describe("onboardingPrefill", () => {
  it("keeps short summaries and trims names", () => {
    expect(onboardingPrefill({ brand: " Aesop ", website: "https://aesop.com", summary: "Botanical skincare." }, 300)).toEqual({ name: "Aesop", website: "https://aesop.com", description: "Botanical skincare." });
  });
  it("cuts long summaries to the description limit", () => {
    const d = onboardingPrefill({ brand: "A", website: "https://a.com", summary: "word ".repeat(100) }, 50).description;
    expect(d.length).toBeLessThanOrEqual(50);
  });
});
