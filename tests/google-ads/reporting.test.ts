import { describe, expect, it, vi, afterEach } from "vitest";
import { googleMetrics, googleReportQueries, totalGoogleMetrics } from "@/lib/google-ads/reporting";
import { searchGoogleAdsReport, type GoogleAdsAccess } from "@/lib/google-ads/google-ads.server";
import { resultsTab } from "@/lib/app-navigation";

afterEach(() => vi.unstubAllGlobals());
describe("brand Google Ads results", () => {
  it("keeps Google Ads as a separately remembered Results tab", () => { expect(resultsTab("google")).toBe("google"); expect(resultsTab("meta")).toBe("meta"); });
  it("converts micros and calculates CTR and ROAS without treating conversions as purchases", () => {
    expect(googleMetrics({ impressions: "1000", clicks: "25", costMicros: "5000000", conversions: 1.5, conversionsValue: 20 })).toEqual({ impressions: 1000, clicks: 25, spend: 5, conversions: 1.5, conversionValue: 20, ctr: 2.5, cpc: .2, roas: 4 });
    expect(googleMetrics({}).roas).toBeNull(); expect(googleMetrics({}).ctr).toBeNull();
  });
  it("calculates weighted account totals from daily rows instead of summing ratios", () => {
    const t = totalGoogleMetrics([{ impressions: 100, clicks: 10, costMicros: 1000000, conversionsValue: 5 }, { impressions: 900, clicks: 10, costMicros: 9000000, conversionsValue: 15 }]);
    expect(t.ctr).toBe(2); expect(t.roas).toBe(2); expect(t.spend).toBe(10);
  });
  it("uses explicit inclusive dates for 90 days and a customer-grain daily chart", () => {
    const q = googleReportQueries("90", "2026-12-18", "", "", null);
    expect(q.since).toBe("2026-09-20"); expect(q.until).toBe("2026-12-18"); expect(q.daily).toContain("FROM customer"); expect(q.daily).not.toContain("campaign.id");
  });
  it("filters the daily totals by the selected campaign but keeps the full campaign picker", () => {
    const q = googleReportQueries("28", "2026-12-18", "", "", "123");
    expect(q.daily).toContain("FROM campaign"); expect(q.daily).toContain("campaign.id = 123"); expect(q.campaigns).not.toContain("campaign.id =");
    expect(googleReportQueries("28", "2026-12-18", "", "", "123 OR 1=1").daily).not.toContain("OR 1=1");
  });
  it("clamps custom dates to the account's today", () => { const q = googleReportQueries("custom", "2026-12-18", "2026-12-01", "2026-12-31", null); expect(q.until).toBe("2026-12-18"); });
  it("reads every page using the same selected account and manager without returning partial data", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ id: 1 }], nextPageToken: "next" }))).mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ id: 2 }] })));
    vi.stubGlobal("fetch", fetchMock);
    const access: GoogleAdsAccess = { customerId: "123", loginCustomerId: "456", accessToken: "test", env: { clientId: "test", secret: "test", tokenKey: "test", developerToken: null } };
    expect(await searchGoogleAdsReport(access, "SELECT campaign.id FROM campaign")).toEqual([{ id: 1 }, { id: 2 }]);
    expect(fetchMock.mock.calls[1]?.[0]).toContain("customers/123/");
    const request = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect(JSON.parse(String(request.body)).pageToken).toBe("next"); expect((request.headers as Record<string, string>)["login-customer-id"]).toBe("456");
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ results: [{ id: 1 }], nextPageToken: "next" }))).mockResolvedValueOnce(new Response("{}", { status: 503 }));
    await expect(searchGoogleAdsReport(access, "SELECT campaign.id FROM campaign")).rejects.toThrow();
  });
});