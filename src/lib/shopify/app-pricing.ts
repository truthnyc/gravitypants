// Shopify App Pricing rules (pure, shared by server and browser). Shopify hosts the plan page and
// creates the subscription; we only read it. Each handle maps to the same app plan as gravitypants.com.
import { z } from "zod";
import { PLANS, TRIAL, type PlanId } from "@/lib/stillframe/plans-config";

/** Handles the app sells: the same plans gravitypants.com sells, plus the free plan. */
export const SHOPIFY_PLAN_HANDLES = ["free", "business", "team"] as const;
/** No longer sold; kept so shops already on it keep their plan and limits. */
export const RETIRED_SHOPIFY_HANDLES = ["simple"] as const;
export type ShopifyPlanHandle = (typeof SHOPIFY_PLAN_HANDLES)[number] | (typeof RETIRED_SHOPIFY_HANDLES)[number];
export const CACHE_MS = 5 * 60 * 1000;
/** Plans Gravity Pants staff can give a custom-app store (Shopify cannot bill those). */
export const STAFF_PLAN_HANDLES = ["free", "starter", "team"] as const;
export type StaffPlanHandle = (typeof STAFF_PLAN_HANDLES)[number];
/** Any plan a store can hold: sold or grandfathered on Shopify, or set by staff. */
export type PlanHandle = ShopifyPlanHandle | StaffPlanHandle;
export const MANAGED_PLAN_NOTE = "Your plan is managed by Gravity Pants";
export type StaffPlan = { plan: string | null | undefined; until: string | null | undefined };

/** The staff-set plan in force now: Free when none is set or its end date has passed; no end date never ends. */
export function staffPlanNow(s: StaffPlan | null, now = Date.now()): StaffPlanHandle {
  if (!s || (s.plan !== "starter" && s.plan !== "team")) return "free";
  if (s.until && !(Date.parse(s.until) > now)) return "free";
  return s.plan;
}

/** A handle we still honour, offered or grandfathered. */
export const isPlanHandle = (h: unknown): h is ShopifyPlanHandle =>
  typeof h === "string" && ([...SHOPIFY_PLAN_HANDLES, ...RETIRED_SHOPIFY_HANDLES] as readonly string[]).includes(h);
/** A handle saved on a store row, which may also be a staff-set plan. */
export const isStoredHandle = (h: unknown): h is PlanHandle => isPlanHandle(h) || h === "starter";
export const isYearly = (period: string | null | undefined) => /ANNUAL|YEAR/i.test(period ?? "");

/** workspace_billing.plan for a handle + billing period ('trial' = the web free trial). */
export function appPlanFor(handle: PlanHandle, period?: string | null): string {
  if (handle === "free") return "trial";
  return isYearly(period) ? `${handle}_yearly` : handle;
}

export type PlanLimits = { name: string; seats: number; exports: number; total: boolean; watermark: "after_first" | "never" };
export function limitsFor(handle: PlanHandle): PlanLimits {
  if (handle === "free") return { name: "Free", seats: 1, exports: TRIAL.exports, total: true, watermark: "after_first" };
  const p = PLANS.find((x) => x.id === (handle as PlanId))!;
  return { name: p.name, seats: p.seats, exports: p.monthlyExports, total: false, watermark: "never" };
}

/** Shopify names one app two ways. The Partner API's subscription lookup (`activeSubscription`) wants
 *  `gid://shopify/App/<id>`; its app lookup (`app(id:)`) wants `gid://partners/App/<id>`, and each rejects the other.
 *  Accepts either form (or the bare number) and returns the requested one; null when there is no app number. */
export function appGid(value: string | null | undefined, form: "shopify" | "partners"): string | null {
  const m = /^(?:gid:\/\/(?:shopify|partners)\/App\/)?(\d+)$/.exec((value ?? "").trim());
  return m ? `gid://${form}/App/${m[1]}` : null;
}

/** Shopify's hosted plan page. storeHandle is the myshopify prefix. */
export function pricingPlansUrl(shopDomain: string, appHandle: string) {
  const store = shopDomain.replace(/\.myshopify\.com$/, "");
  return `https://admin.shopify.com/store/${encodeURIComponent(store)}/charges/${encodeURIComponent(appHandle)}/pricing_plans`;
}

export type ActiveSubscription = {
  billingPeriod: string | null;
  cancelAtEndOfCycle: boolean | null;
  trialEndsAt: string | null;
  currentBillingCycle: { startTime: string; endTime: string } | null;
  items: { handle: string }[];
} | null;

export type StoredPlan = { handle: PlanHandle; period: string | null; checkedAt: string | null; cycleStart: string | null; cycleEnd: string | null; cancelAtEnd: boolean };

/** A Partner API answer → plan to store. null subscription (or unknown handle) means free. */
export function planFromSubscription(sub: ActiveSubscription, now = new Date()): StoredPlan {
  const h = sub?.items?.[0]?.handle;
  if (!sub || !isPlanHandle(h) || h === "free") return { handle: "free", period: null, checkedAt: now.toISOString(), cycleStart: null, cycleEnd: null, cancelAtEnd: false };
  return {
    handle: h,
    period: sub.billingPeriod ?? null,
    checkedAt: now.toISOString(),
    cycleStart: sub.currentBillingCycle?.startTime ?? null,
    cycleEnd: sub.currentBillingCycle?.endTime ?? null,
    cancelAtEnd: Boolean(sub.cancelAtEndOfCycle),
  };
}

/** Only a confirmed paid plan is cached. */
export const cacheFresh = (p: StoredPlan, now = Date.now()) => p.handle !== "free" && !!p.checkedAt && now - Date.parse(p.checkedAt) < CACHE_MS;

export type Deps = {
  billingSource: "web" | "shopify";
  stored: StoredPlan;
  configured: boolean;
  fetchSubscription: () => Promise<ActiveSubscription>;
  save: (p: StoredPlan) => Promise<void>;
  force?: boolean;
  /** Set for custom-app stores: staff decide the plan and Shopify is never asked. */
  staff?: StaffPlan | null;
  now?: number;
};
export type Resolved = { source: "web" | "shopify" | "staff"; plan: StoredPlan; checked: boolean; error?: string };

/** Web billing skips Shopify; errors keep the last confirmed plan (never downgrade on a failed check). */
export async function resolveShopPlan(d: Deps): Promise<Resolved> {
  if (d.billingSource === "web") return { source: "web", plan: d.stored, checked: false };
  if (d.staff !== undefined) {
    const handle = staffPlanNow(d.staff, d.now);
    const plan: StoredPlan = { handle, period: null, checkedAt: new Date(d.now ?? Date.now()).toISOString(), cycleStart: null, cycleEnd: null, cancelAtEnd: false };
    // Saved only when it changes (set by staff, or the end date passed), so the SQL export rules follow.
    if (handle !== d.stored.handle) await d.save(plan);
    return { source: "staff", plan, checked: false };
  }
  if (!d.configured) return { source: "shopify", plan: { ...d.stored, handle: "free", period: null }, checked: false };
  if (!d.force && cacheFresh(d.stored)) return { source: "shopify", plan: d.stored, checked: false };
  try {
    const plan = planFromSubscription(await d.fetchSubscription());
    await d.save(plan);
    return { source: "shopify", plan, checked: true };
  } catch (e) {
    return { source: "shopify", plan: d.stored, checked: false, error: (e as Error).message };
  }
}

/** What staff submit to set a custom-app store's plan: an end date is optional and must be in the future. */
export const staffPlanInput = z.object({
  shop: z.string().regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/),
  plan: z.enum(STAFF_PLAN_HANDLES),
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
}).refine((v) => !v.until || Date.parse(`${v.until}T23:59:59Z`) > Date.now(), { path: ["until"], message: "Choose a future end date." });
