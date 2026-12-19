// Pure rules for the paused Demand Gen ad made from a reel (browser- and server-safe, tested).
import { z } from "zod";

/** Google's own text limits for a Demand Gen video ad. */
export const AD_LIMITS = { headline: 40, description: 90, businessName: 25 } as const;
/** Sizes used in the ad, in the order they are offered. 4:5 uploads stay in the asset library only. */
export const AD_VIDEO_RATIOS = ["9:16", "1:1", "16:9"] as const;

/** Country targets: Google's geo target constant per ISO country. */
export const GOOGLE_AD_COUNTRIES: Record<string, { name: string; geo: number }> = {
  US: { name: "United States", geo: 2840 }, CA: { name: "Canada", geo: 2124 }, GB: { name: "United Kingdom", geo: 2826 },
  IE: { name: "Ireland", geo: 2372 }, AU: { name: "Australia", geo: 2036 }, NZ: { name: "New Zealand", geo: 2554 },
  DE: { name: "Germany", geo: 2276 }, FR: { name: "France", geo: 2250 }, ES: { name: "Spain", geo: 2724 },
  IT: { name: "Italy", geo: 2380 }, NL: { name: "Netherlands", geo: 2528 }, SE: { name: "Sweden", geo: 2752 },
  DK: { name: "Denmark", geo: 2208 }, NO: { name: "Norway", geo: 2578 }, JP: { name: "Japan", geo: 2392 },
  MX: { name: "Mexico", geo: 2484 }, BR: { name: "Brazil", geo: 2076 },
};
export const GOOGLE_AD_LANGUAGES: Record<string, { name: string; id: number }> = {
  en: { name: "English", id: 1000 }, de: { name: "German", id: 1001 }, fr: { name: "French", id: 1002 }, es: { name: "Spanish", id: 1003 },
  it: { name: "Italian", id: 1004 }, ja: { name: "Japanese", id: 1005 }, nl: { name: "Dutch", id: 1010 }, pt: { name: "Portuguese", id: 1014 },
};

/** Budgets are whole cents in the form and micros (millionths) at Google. */
export const toMicros = (amount: number) => Math.round(amount * 100) * 10_000;
export const fromMicros = (micros: number) => micros / 1_000_000;
export const formatBudget = (micros: number, currency: string) => {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(fromMicros(micros)); } catch { return `${fromMicros(micros).toFixed(2)} ${currency}`; }
};

export const adFormSchema = z.object({
  headline: z.string().trim().min(1, "Add a headline.").max(AD_LIMITS.headline),
  description: z.string().trim().min(1, "Add a description.").max(AD_LIMITS.description),
  businessName: z.string().trim().min(1, "Add your business name.").max(AD_LIMITS.businessName),
  finalUrl: z.string().trim().max(2000).refine((u) => { try { return new URL(u).protocol === "https:"; } catch { return false; } }, "Enter a link that starts with https://"),
  dailyBudget: z.number().positive("Set a daily budget.").max(100_000),
  country: z.string().refine((c) => c in GOOGLE_AD_COUNTRIES),
  language: z.string().refine((l) => l in GOOGLE_AD_LANGUAGES),
});
export type AdForm = z.infer<typeof adFormSchema>;

/** Shortens prefilled text to Google's limit on a word boundary. */
export function clip(text: string, max: number) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd();
}

export const campaignName = (reelName: string, stamp: string) => `Gravity Pants · ${(reelName.replace(/\s+/g, " ").trim() || "Reel").slice(0, 120)} · ${stamp}`;

/** One ready video per ad size, in the offered order. */
export function pickAdVideos(assets: { format: string | null; state: string; asset_resource: string | null }[]) {
  return AD_VIDEO_RATIOS.flatMap((ratio) => {
    const a = assets.find((x) => x.format === ratio && x.state === "ready" && x.asset_resource);
    return a?.asset_resource ? [{ ratio, asset: a.asset_resource }] : [];
  });
}

export type DemandGenInput = { customerId: string; name: string; budgetMicros: number; headline: string; description: string; businessName: string; finalUrl: string; country: string; language: string; videoAssets: string[]; logoPng: string };

/** Everything for one ad in a single request, linked by temporary IDs. Campaign, ad group and ad are all created PAUSED. */
export function demandGenOperations(o: DemandGenInput) {
  const c = `customers/${o.customerId}`;
  const budget = `${c}/campaignBudgets/-1`, campaign = `${c}/campaigns/-2`, adGroup = `${c}/adGroups/-3`, logo = `${c}/assets/-4`;
  const geo = GOOGLE_AD_COUNTRIES[o.country]?.geo, lang = GOOGLE_AD_LANGUAGES[o.language]?.id;
  if (!geo || !lang) throw new Error("Unknown country or language.");
  if (!o.videoAssets.length) throw new Error("No video to advertise.");
  return [
    { campaignBudgetOperation: { create: { resourceName: budget, name: `${o.name} budget`, amountMicros: String(o.budgetMicros), deliveryMethod: "STANDARD", explicitlyShared: false } } },
    { campaignOperation: { create: { resourceName: campaign, name: o.name, status: "PAUSED", advertisingChannelType: "DEMAND_GEN", campaignBudget: budget, targetSpend: {}, containsEuPoliticalAdvertising: "DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING" } } },
    { adGroupOperation: { create: { resourceName: adGroup, name: `${o.name} ad group`, campaign, status: "PAUSED" } } },
    { adGroupCriterionOperation: { create: { adGroup, location: { geoTargetConstant: `geoTargetConstants/${geo}` } } } },
    { adGroupCriterionOperation: { create: { adGroup, language: { languageConstant: `languageConstants/${lang}` } } } },
    { assetOperation: { create: { resourceName: logo, name: `${o.name} logo`, type: "IMAGE", imageAsset: { data: o.logoPng } } } },
    { adGroupAdOperation: { create: { adGroup, status: "PAUSED", ad: { name: o.name, finalUrls: [o.finalUrl], demandGenVideoResponsiveAd: {
      businessName: { text: o.businessName }, headlines: [{ text: o.headline }], longHeadlines: [{ text: o.headline }], descriptions: [{ text: o.description }],
      logoImages: [{ asset: logo }], videos: o.videoAssets.map((asset) => ({ asset })),
    } } } } },
  ];
}

type AdResources = { campaign: string; adGroup: string; ad: string };
/** Turning on enables the campaign, its ad group and its ad together; nothing else changes. */
export const turnOnOperations = (r: AdResources) => [
  { campaignOperation: { update: { resourceName: r.campaign, status: "ENABLED" }, updateMask: "status" } },
  { adGroupOperation: { update: { resourceName: r.adGroup, status: "ENABLED" }, updateMask: "status" } },
  { adGroupAdOperation: { update: { resourceName: r.ad, status: "ENABLED" }, updateMask: "status" } },
];
export const pauseOperations = (r: Pick<AdResources, "campaign">) => [{ campaignOperation: { update: { resourceName: r.campaign, status: "PAUSED" }, updateMask: "status" } }];
export const budgetOperations = (budget: string, micros: number) => [{ campaignBudgetOperation: { update: { resourceName: budget, amountMicros: String(micros) }, updateMask: "amount_micros" } }];

export const adStatusLabel = (s: string) => ({ PAUSED: "Paused", ENABLED: "On", REMOVED: "Removed in Google Ads", CREATING: "Creating", FAILED: "Failed" })[s] ?? "Paused";

/** Results rows from Google mapped to our saved daily numbers; rows for campaigns we did not create are dropped. */
export type MetricRow = { campaign?: { id?: string | number; status?: string }; segments?: { date?: string }; metrics?: { impressions?: string | number; videoTrueviewViews?: string | number; clicks?: string | number; conversions?: string | number; costMicros?: string | number } };
export function dailyMetricRows(rows: MetricRow[], ours: Map<string, { id: string; workspaceId: string }>, currency: string) {
  return rows.flatMap((r) => {
    const c = ours.get(String(r.campaign?.id ?? "")), day = r.segments?.date;
    if (!c || !day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
    const m = r.metrics ?? {};
    return [{ workspace_id: c.workspaceId, campaign_id: c.id, day, impressions: Number(m.impressions ?? 0), views: Number(m.videoTrueviewViews ?? 0), clicks: Number(m.clicks ?? 0), conversions: Number(m.conversions ?? 0), cost_micros: Number(m.costMicros ?? 0), currency }];
  });
}
export const metricsQuery = (ids: string[]) => `SELECT campaign.id, segments.date, metrics.impressions, metrics.video_trueview_views, metrics.clicks, metrics.conversions, metrics.cost_micros FROM campaign WHERE campaign.id IN (${ids.filter((i) => /^\d{1,30}$/.test(i)).join(", ")}) AND segments.date DURING LAST_30_DAYS`;
export const statusQuery = (ids: string[]) => `SELECT campaign.id, campaign.status FROM campaign WHERE campaign.id IN (${ids.filter((i) => /^\d{1,30}$/.test(i)).join(", ")})`;
