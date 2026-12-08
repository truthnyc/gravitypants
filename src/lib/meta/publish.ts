// Client-safe Publish to Meta rules shared by the wizard, server checks and tests.

export const META_CTAS = [
  { value: "SHOP_NOW", label: "Shop now" },
  { value: "LEARN_MORE", label: "Learn more" },
  { value: "SIGN_UP", label: "Sign up" },
] as const;
export type MetaCta = (typeof META_CTAS)[number]["value"];

export type PublishWhere =
  | { kind: "existing"; campaignId: string; campaignName: string; adsetId: string }
  | { kind: "new"; name: string; countries: string[]; dailyBudget: number; startDate: string; endDate: string | null };
export type PublishAd = { message: string; headline: string; cta: MetaCta; link: string };

export type PublishStep = "upload" | "processing" | "creative" | "review" | "campaign" | "adset" | "ad" | "swap" | "done";
export type PublishMode = "publish" | "swap" | "copy" | "new_ad";
export type PublishPayload = {
  key: string; reelId: string; title: string; userId: string;
  where: PublishWhere; ad: PublishAd; step: PublishStep; confirmed?: boolean; mode?: PublishMode; targetAdId?: string;
  videoId?: string; videoStartedAt?: string; imageUrl?: string; creativeId?: string;
  campaignId?: string; adsetId?: string; adId?: string;
  error?: { step: PublishStep; title: string; message: string } | null;
};

/** Steps shown on the reel page, in order. */
export const PROGRESS: Array<{ label: string; steps: PublishStep[] }> = [
  { label: "Uploading video", steps: ["upload"] },
  { label: "Processing", steps: ["processing", "creative", "review"] },
  { label: "Creating campaign", steps: ["campaign", "adset"] },
  { label: "Creating ad", steps: ["ad", "swap"] },
  { label: "Done", steps: ["done"] },
];

/** Destination link with Gravity Pants tracking appended; existing parameters are kept. */
export function withUtm(link: string, campaignName: string, reelId: string): string {
  const u = new URL(link);
  u.searchParams.set("utm_source", "meta");
  u.searchParams.set("utm_medium", "paid_social");
  u.searchParams.set("utm_campaign", campaignName);
  u.searchParams.set("utm_content", reelId);
  return u.toString();
}

/** A new campaign's budget must be positive and no more than the owner's cap. */
export function budgetProblem(daily: number, max: number | null): string | null {
  if (max == null) return "The account owner needs to set a maximum daily budget on Brand home first.";
  if (!Number.isFinite(daily) || daily <= 0) return "Enter a daily budget above zero.";
  if (daily > max) return `The daily budget can't be more than the maximum of ${max.toFixed(2)}.`;
  return null;
}

/** Meta budgets are sent in the currency's smallest unit. */
const ZERO_DECIMAL = new Set(["JPY", "KRW", "CLP", "VND", "TWD", "HUF", "ISK", "COP", "IDR", "PYG", "UGX"]);
export const toMinorUnits = (amount: number, currency: string) => Math.round(ZERO_DECIMAL.has(currency) ? amount : amount * 100);
export const fromMinorUnits = (minor: number, currency: string) => (ZERO_DECIMAL.has(currency) ? minor : minor / 100);

export type StatusBadge = { label: string; tone: "muted" | "blue" | "green" | "red" | "amber" };
export function statusBadge(effective: string | null | undefined): StatusBadge {
  switch (effective) {
    case "ACTIVE": return { label: "Active", tone: "green" };
    case "IN_PROCESS": case "PENDING_REVIEW": return { label: "In review", tone: "blue" };
    case "DISAPPROVED": return { label: "Rejected", tone: "red" };
    case "WITH_ISSUES": return { label: "With issues", tone: "amber" };
    case "PAUSED": case "CAMPAIGN_PAUSED": case "ADSET_PAUSED": return { label: "Paused", tone: "muted" };
    default: return { label: effective ? effective.replace(/_/g, " ").toLowerCase() : "Unknown", tone: "muted" };
  }
}
export const needsReviewRefresh = (s: string | null | undefined) => s === "IN_PROCESS" || s === "PENDING_REVIEW";

/** Meta's review/issue reason in plain words. */
export function statusReason(raw: Record<string, unknown> | null | undefined): string | null {
  const fb = raw?.["ad_review_feedback"] as { global?: Record<string, string> } | undefined;
  const g = fb?.global ? Object.values(fb.global).filter(Boolean) : [];
  if (g.length) return g.join(" ");
  const issues = raw?.["issues_info"] as Array<{ error_summary?: string; error_message?: string }> | undefined;
  const i = (issues ?? []).map((x) => x.error_summary || x.error_message).filter(Boolean);
  return i.length ? i.join(" ") : null;
}

/** Only Meta's own preview iframe address is rendered, inside a sandboxed frame. */
export function previewSrc(body: string | undefined): string | null {
  const m = /src="([^"]+)"/.exec(body ?? "");
  const src = m?.[1]?.replace(/&amp;/g, "&");
  if (!src) return null;
  try {
    const u = new URL(src);
    return u.protocol === "https:" && /(^|\.)facebook\.com$/.test(u.hostname) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Fields that exist on each Meta level: campaigns use stop_time (never end_time); only ad sets have end_time. */
export const META_FIELDS = {
  campaign: "id,name,status,effective_status,daily_budget,lifetime_budget,stop_time",
  adset: "id,name,status,effective_status,daily_budget,lifetime_budget,end_time,campaign_id",
  ad: "id,name,status,effective_status,adset_id,creative{id}",
} as const;

/** True when a campaign holds the budget itself (campaign budget), so ad sets don't. */
export function hasOwnBudget(o: { daily_budget?: unknown; lifetime_budget?: unknown } | null | undefined) {
  return Number(o?.daily_budget ?? 0) > 0 || Number(o?.lifetime_budget ?? 0) > 0;
}

/** Picks where the budget lives from the live campaign and ad set: the campaign when it has its own budget, else the ad set. End date always comes from the ad set. */
export function resolveBudget(camp: Record<string, any>, set: Record<string, any>, ids: { campaignId: string; adsetId: string }) {
  const useCamp = hasOwnBudget(camp);
  const src = useCamp ? camp : set;
  const kind: "daily" | "lifetime" = Number(src["daily_budget"] ?? 0) > 0 ? "daily" : "lifetime";
  return { level: useCamp ? ("campaign" as const) : ("adset" as const), id: useCamp ? ids.campaignId : ids.adsetId, kind, minor: Number((kind === "daily" ? src["daily_budget"] : src["lifetime_budget"]) ?? 0), endTime: (set["end_time"] as string | undefined) ?? null };
}
