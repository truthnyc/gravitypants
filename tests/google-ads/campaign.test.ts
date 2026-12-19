import { describe, expect, it } from "vitest";
import { AD_LIMITS, adFormSchema, budgetOperations, clip, dailyMetricRows, demandGenOperations, metricsQuery, pauseOperations, pickAdVideos, toMicros, turnOnOperations } from "@/lib/google-ads/campaign";
import { PURGE_DAYS, googleAdsAuthUrl, purgeAfter, sendTargetWithoutAccount, youtubeChannelId } from "@/lib/google-ads/google-ads";
import { friendlyGoogleAdsError } from "@/lib/google-ads/errors";

const input = { customerId: "1234567890", name: "Gravity Pants · Ice Cream · 2026-12-19 01:30", budgetMicros: toMicros(12.5), headline: "Best sellers", description: "Small batch ice cream", businessName: "Scoop", finalUrl: "https://scoop.example/shop", country: "US", language: "en", videoAssets: ["customers/1234567890/assets/1", "customers/1234567890/assets/2"], logoPng: "iVBORw0KGgoAAAA" };
const statuses = (ops: unknown[]) => JSON.stringify(ops).match(/"status":"[A-Z]+"/g) ?? [];

describe("paused Demand Gen ad", () => {
  it("creates the campaign, ad group and ad PAUSED, never on", () => {
    const ops = demandGenOperations(input);
    expect(statuses(ops)).toEqual(['"status":"PAUSED"', '"status":"PAUSED"', '"status":"PAUSED"']);
    expect(JSON.stringify(ops)).not.toContain("ENABLED");
  });
  it("sends the budget the user typed, as a non-shared daily budget", () => {
    const budget = demandGenOperations(input)[0] as { campaignBudgetOperation: { create: { amountMicros: string; explicitlyShared: boolean } } };
    expect(budget.campaignBudgetOperation.create).toMatchObject({ amountMicros: "12500000", explicitlyShared: false });
    expect(toMicros(0.01)).toBe(10_000);
  });
  it("is a Demand Gen campaign with every chosen video and the brand's text and link", () => {
    const ops = demandGenOperations(input);
    expect(ops[1]).toMatchObject({ campaignOperation: { create: { advertisingChannelType: "DEMAND_GEN", containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING" } } });
    const ad = (ops[6] as { adGroupAdOperation: { create: { ad: { finalUrls: string[]; demandGenVideoResponsiveAd: { videos: { asset: string }[]; businessName: { text: string } } } } } }).adGroupAdOperation.create.ad;
    expect(ad.finalUrls).toEqual(["https://scoop.example/shop"]);
    expect(ad.demandGenVideoResponsiveAd.videos.map((v) => v.asset)).toEqual(input.videoAssets);
    expect(ad.demandGenVideoResponsiveAd.businessName.text).toBe("Scoop");
  });
  it("refuses an ad with no video or an unknown country", () => {
    expect(() => demandGenOperations({ ...input, videoAssets: [] })).toThrow();
    expect(() => demandGenOperations({ ...input, country: "ZZ" })).toThrow();
  });
  it("uses 9:16 first, then 1:1 and 16:9 when ready, and never 4:5", () => {
    const a = (format: string, state = "ready") => ({ format, state, asset_resource: `r/${format}` });
    expect(pickAdVideos([a("16:9"), a("4:5"), a("9:16"), a("1:1", "processing")]).map((v) => v.ratio)).toEqual(["9:16", "16:9"]);
  });
  it("turning on changes status only; pausing touches the campaign only; a budget change touches the budget only", () => {
    const on = turnOnOperations({ campaign: "c", adGroup: "g", ad: "a" });
    expect(on).toHaveLength(3);
    expect(JSON.stringify(on)).not.toMatch(/amountMicros|budget/i);
    expect(pauseOperations({ campaign: "c" })).toEqual([{ campaignOperation: { update: { resourceName: "c", status: "PAUSED" }, updateMask: "status" } }]);
    expect(budgetOperations("b", 5_000_000)).toEqual([{ campaignBudgetOperation: { update: { resourceName: "b", amountMicros: "5000000" }, updateMask: "amount_micros" } }]);
  });
  it("holds the form to Google's text limits and an https link", () => {
    const ok = { headline: "Hi", description: "There", businessName: "Scoop", finalUrl: "https://a.example", dailyBudget: 5, country: "US", language: "en" };
    expect(adFormSchema.safeParse(ok).success).toBe(true);
    expect(adFormSchema.safeParse({ ...ok, headline: "x".repeat(AD_LIMITS.headline + 1) }).success).toBe(false);
    expect(adFormSchema.safeParse({ ...ok, finalUrl: "http://a.example" }).success).toBe(false);
    expect(adFormSchema.safeParse({ ...ok, dailyBudget: 0 }).success).toBe(false);
    expect(clip("A very long headline that keeps going past the limit", 20).length).toBeLessThanOrEqual(20);
  });
});

describe("daily results", () => {
  it("keeps impressions, views, clicks, conversions and cost only for campaigns we created", () => {
    const ours = new Map([["77", { id: "local", workspaceId: "ws" }]]);
    const rows = dailyMetricRows([
      { campaign: { id: "77" }, segments: { date: "2026-12-18" }, metrics: { impressions: "100", videoTrueviewViews: "40", clicks: "7", conversions: 1.5, costMicros: "2500000" } },
      { campaign: { id: "99" }, segments: { date: "2026-12-18" }, metrics: { impressions: "5" } },
    ], ours, "USD");
    expect(rows).toEqual([{ workspace_id: "ws", campaign_id: "local", day: "2026-12-18", impressions: 100, views: 40, clicks: 7, conversions: 1.5, cost_micros: 2_500_000, currency: "USD" }]);
  });
  it("asks only for numeric campaign IDs", () => {
    expect(metricsQuery(["77", "1 OR 1=1"])).toContain("campaign.id IN (77)");
  });
});

describe("connection rules", () => {
  it("asks Google for Google Ads access, openid and email, and nothing carried over", () => {
    const url = new URL(googleAdsAuthUrl({ clientId: "id", state: "s" }));
    expect(url.searchParams.get("scope")).toBe("https://www.googleapis.com/auth/adwords openid email");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.has("include_granted_scopes")).toBe(false);
  });
  it("reads a channel ID from the ID or a channel link, and refuses handles", () => {
    const id = "UC" + "a".repeat(22);
    expect(youtubeChannelId(` ${id} `)).toBe(id);
    expect(youtubeChannelId(`https://www.youtube.com/channel/${id}/videos`)).toBe(id);
    expect(youtubeChannelId("https://www.youtube.com/@scoop")).toBeNull();
    expect(youtubeChannelId("UCshort")).toBeNull();
  });
  it("deletes what is left 30 days after a disconnect and drops the account name from the reel's sent line", () => {
    expect(PURGE_DAYS).toBe(30);
    expect(purgeAfter(new Date("2026-12-01T00:00:00Z")).toISOString()).toBe("2026-12-31T00:00:00.000Z");
    expect(sendTargetWithoutAccount("Gravity Pants · Portrait")).toBe("Portrait");
    expect(sendTargetWithoutAccount("Portrait")).toBe("Portrait");
  });
  it("explains a refused channel or budget in plain words with Google's text as details", () => {
    expect(friendlyGoogleAdsError({ code: "YOUTUBE_CHANNEL_NOT_OWNED", message: "nope" })).toMatchObject({ title: "YouTube channel not accepted", details: "nope · YOUTUBE_CHANNEL_NOT_OWNED" });
    expect(friendlyGoogleAdsError({ code: "MONEY_AMOUNT_TOO_SMALL", message: "The budget is too low" }).title).toBe("Budget not accepted");
  });
});
