import { describe, expect, it } from "vitest";
import { actionValue, buildTree, businessUsagePercent, dayInZone, retryDelayMinutes, withRatios } from "@/lib/meta/reporting";

describe("Meta reporting rules", () => {
  it("prefers purchase and falls back to pixel purchase", () => {
    expect(actionValue([{ action_type: "offsite_conversion.fb_pixel_purchase", value: "3" }, { action_type: "purchase", value: "5" }], "purchase")).toBe(5);
    expect(actionValue([{ action_type: "offsite_conversion.fb_pixel_purchase", value: "3" }], "purchase")).toBe(3);
    expect(actionValue([{ action_type: "landing_page_view", value: "7" }], "landing_page_view")).toBe(7);
  });
  it("stops above 75% business usage", () => {
    expect(businessUsagePercent(JSON.stringify({ "123": [{ call_count: 80, total_cputime: 10, total_time: 5 }] }))).toBe(80);
    expect(businessUsagePercent(null)).toBe(0);
  });
  it("computes ratios from summed totals", () => {
    const m = withRatios({ spend: 50, impressions: 10000, reach: 8000, clicks: 200, purchases: 4, purchaseValue: 150 });
    expect(m.ctr).toBeCloseTo(2);
    expect(m.cpc).toBeCloseTo(0.25);
    expect(m.cpm).toBeCloseTo(5);
    expect(m.roas).toBeCloseTo(3);
    expect(withRatios({ spend: 0, impressions: 0, reach: 0, clicks: 0, purchases: 0, purchaseValue: 0 }).roas).toBeNull();
  });
  it("nests ads under ad sets under campaigns", () => {
    const row = { campaign_id: "1", adset_id: "2", ad_id: "3", date: "2026-12-01", spend: 10, impressions: 100, reach: 90, clicks: 5, purchases: 1, purchase_value: 30 };
    const tree = buildTree([row, { ...row, date: "2026-12-02" }], [{ level: "campaign", meta_id: "1", parent_meta_id: null, name: "Winter", effective_status: "ACTIVE" }]);
    expect(tree[0]?.name).toBe("Winter");
    expect(tree[0]?.metrics.spend).toBe(20);
    expect(tree[0]?.children[0]?.children[0]?.id).toBe("3");
  });
  it("uses the ad account time zone for today", () => {
    expect(dayInZone("America/Los_Angeles", 0, new Date("2026-12-08T03:00:00Z"))).toBe("2026-12-07");
  });
  it("backs off between retries", () => {
    expect([1, 2].map(retryDelayMinutes)).toEqual([5, 10]);
  });
});
