import { describe, expect, it } from "vitest";
import { budgetProblem, previewSrc, statusBadge, toMinorUnits, withUtm } from "@/lib/meta/publish";

describe("Publish to Meta rules", () => {
  it("appends the Gravity Pants tracking parameters and keeps existing ones", () => {
    const u = new URL(withUtm("https://shop.example.com/p?color=red", "Winter sale", "abc"));
    expect(u.searchParams.get("color")).toBe("red");
    expect(u.searchParams.get("utm_source")).toBe("meta");
    expect(u.searchParams.get("utm_medium")).toBe("paid_social");
    expect(u.searchParams.get("utm_campaign")).toBe("Winter sale");
    expect(u.searchParams.get("utm_content")).toBe("abc");
  });
  it("blocks a daily budget above the owner's maximum", () => {
    expect(budgetProblem(25, 20)).toMatch(/more than the maximum/);
    expect(budgetProblem(20, 20)).toBeNull();
    expect(budgetProblem(10, null)).toMatch(/owner/);
  });
  it("sends budgets in minor units", () => {
    expect(toMinorUnits(15.5, "USD")).toBe(1550);
    expect(toMinorUnits(2000, "JPY")).toBe(2000);
  });
  it("labels review states", () => {
    expect(statusBadge("PENDING_REVIEW").label).toBe("In review");
    expect(statusBadge("DISAPPROVED").label).toBe("Rejected");
    expect(statusBadge("WITH_ISSUES").label).toBe("With issues");
    expect(statusBadge("PAUSED").label).toBe("Paused");
  });
  it("only renders Meta's own preview frames", () => {
    expect(previewSrc('<iframe src="https://www.facebook.com/ads/api/preview_iframe.php?d=1&amp;t=2"></iframe>')).toBe("https://www.facebook.com/ads/api/preview_iframe.php?d=1&t=2");
    expect(previewSrc('<iframe src="https://evil.example.com/x"></iframe>')).toBeNull();
  });
});
