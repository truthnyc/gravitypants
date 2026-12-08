import { describe, expect, it } from "vitest";
import { APP_NAV, appNavActive, legacyAppDestination, resultsTab, resultsTabKey, resultsSearchSchema } from "@/lib/app-navigation";
describe("signed-in navigation", () => {
  it("has exactly the four requested sections in order", () => {
    expect(APP_NAV.map((n) => n.to)).toEqual(["/app/reels", "/app/brand", "/app/channels", "/app/results"]);
  });
  for (const [old, path, tab] of [["ads", "reels", null], ["exports", "reels", "exports"], ["brand-home", "channels", null], ["stats", "results", "organic"], ["meta-ads", "results", "meta"]] as const) {
    it(`redirects ${old} and keeps every query parameter and fragment`, () => {
      const url = new URL(legacyAppDestination(`/app/${old}?range=90&campaign=123&meta=connected&custom=value#section`), "https://test.invalid");
      expect(url.pathname).toBe(`/app/${path}`); expect(url.searchParams.get("range")).toBe("90"); expect(url.searchParams.get("campaign")).toBe("123"); expect(url.searchParams.get("meta")).toBe("connected"); expect(url.searchParams.get("custom")).toBe("value"); expect(url.hash).toBe("#section"); expect(url.searchParams.get("tab")).toBe(tab);
    });
  }
  it("highlights Reels on reel and editor pages", () => { expect(appNavActive("/app/reel/own:123", "/app/reels")).toBe(true); expect(appNavActive("/app/ad/123/edit", "/app/reels")).toBe(true); expect(appNavActive("/app/results", "/app/reels")).toBe(false); });
  it("highlights Results for both tabs without using search params", () => { expect(appNavActive("/app/results", "/app/results")).toBe(true); });
  it("stores the Results tab separately for each user", () => { expect(resultsTabKey("user-a")).not.toBe(resultsTabKey("user-b")); expect(resultsTab("meta")).toBe("meta"); expect(resultsTab("organic")).toBe("organic"); expect(resultsTab(null)).toBe("organic"); });
  it("keeps numeric range and campaign values parsed from old URLs", () => {
    const search = resultsSearchSchema.parse({ tab: "meta", range: 90, campaign: 123 });
    expect(search.range).toBe("90"); expect(search.campaign).toBe("123");
  });
});
