// Shopify App Pricing rules (pure, shared by server and browser). Shopify hosts the plan page and
// creates the subscription; we only read it. Each handle maps to the same app plan as gravitypants.com.
import { z } from "zod";
import { PLAN_LIMITS, PLANS } from "@/lib/stillframe/plans-config";

/** Handles the App Store listing sells. They must match the listing exactly, and each is a key of PLAN_LIMITS. */
export const SHOPIFY_PLAN_HANDLES = ["free", "starter", "team"] as const;
/** No longer sold; kept so shops already on one keep their plan and limits. */
export const RETIRED_SHOPIFY_HANDLES = ["simple", "business"] as const;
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
export const isStoredHandle = (h: unknown): h is PlanHandle => isPlanHandle(h);
export const isYearly = (period: string | null | undefined) => /ANNUAL|YEAR/i.test(period ?? "");

/** workspace_billing.plan for a handle + billing period ('trial' = the web free trial). */
export function appPlanFor(handle: PlanHandle, period?: string | null): string {
  if (handle === "free") return "trial";
  return isYearly(period) ? `${handle}_yearly` : handle;
}

export type PlanLimits = { name: string; seats: number; exports: number; total: boolean; watermark: "after_first" | "never" };
/** A handle's limits, read from the one plan config (PLAN_LIMITS, keyed by plan handle). */
export function limitsFor(handle: PlanHandle): PlanLimits {
  const l = PLAN_LIMITS[handle];
  const name = handle === "free" ? "Free" : (PLANS.find((x) => x.id === handle)?.name ?? handle);
  return { name, seats: l.seats, exports: l.exports, total: l.exportsLifetime, watermark: l.cleanExports == null ? "never" : "after_first" };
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
  pendingUpdate?: { items: { handle: string | null }[] } | null;
} | null;

export type StoredPlan = { handle: PlanHandle; period: string | null; checkedAt: string | null; cycleStart: string | null; cycleEnd: string | null; cancelAtEnd: boolean; pendingHandle?: PlanHandle | null };

/** A Partner API answer → plan to store. null subscription (or unknown handle) means free. */
export function planFromSubscription(sub: ActiveSubscription, now = new Date()): StoredPlan {
  const h = sub?.items?.[0]?.handle;
  const pending = sub?.pendingUpdate?.items?.[0]?.handle;
  if (!sub || !isPlanHandle(h) || h === "free") return freePlan(now.toISOString());
  return {
    handle: h,
    period: sub.billingPeriod ?? null,
    checkedAt: now.toISOString(),
    cycleStart: sub.currentBillingCycle?.startTime ?? null,
    cycleEnd: sub.currentBillingCycle?.endTime ?? null,
    cancelAtEnd: Boolean(sub.cancelAtEndOfCycle),
    pendingHandle: isPlanHandle(pending) ? pending : null,
  };
}

/** The Free plan. `checkedAt` is null when Shopify did not confirm it (cleared on uninstall, or a failed lookup). */
export const freePlan = (checkedAt: string | null = null): StoredPlan => ({ handle: "free", period: null, checkedAt, cycleStart: null, cycleEnd: null, cancelAtEnd: false, pendingHandle: null });

/** A saved paid plan that Shopify last confirmed before the store's latest uninstall: never trusted again. */
export function confirmedBeforeUninstall(p: StoredPlan, lastUninstalledAt: string | null | undefined) {
  if (p.handle === "free" || !lastUninstalledAt) return false;
  return !p.checkedAt || !(Date.parse(p.checkedAt) > Date.parse(lastUninstalledAt));
}

/** Only a confirmed paid plan is cached. */
export const cacheFresh = (p: StoredPlan, now = Date.now()) => p.handle !== "free" && !!p.checkedAt && now - Date.parse(p.checkedAt) < CACHE_MS && !(p.pendingHandle && p.cycleEnd && Date.parse(p.cycleEnd) <= now);

/** Display only: never use a scheduled handle to decide allowances. */
export function pendingPlanText(handle: PlanHandle | null | undefined, endTime: string | null | undefined) {
  if (!handle) return null;
  const name = limitsFor(handle).name;
  if (!endTime || !Number.isFinite(Date.parse(endTime))) return `changes to ${name} at the next billing cycle`;
  const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(endTime));
  return `changes to ${name} on ${date}`;
}

export type Deps = {
  /** Which Shopify app the store installed. App Store ("public") stores are billed only by Shopify. */
  app: "public" | "custom";
  billingSource: "web" | "shopify";
  stored: StoredPlan;
  configured: boolean;
  fetchSubscription: () => Promise<ActiveSubscription>;
  save: (p: StoredPlan) => Promise<void>;
  force?: boolean;
  /** When the store last uninstalled the app (kept after a reinstall). */
  lastUninstalledAt?: string | null;
  /** Set for custom-app stores: staff decide the plan and Shopify is never asked. */
  staff?: StaffPlan | null;
  now?: number;
};
export type Resolved = { source: "web" | "shopify" | "staff"; plan: StoredPlan; checked: boolean; error?: string };

/** App Store stores always read their Shopify subscription and never a website plan; only custom-app stores may use
 *  web billing. "No subscription" (null) or the free plan is a valid answer and sets the store to Free at once.
 *  Only a failed call (network, 5xx, auth) keeps the last confirmed plan, and never a paid plan confirmed before
 *  the store's latest uninstall. */
export async function resolveShopPlan(d: Deps): Promise<Resolved> {
  if (d.app !== "public" && d.billingSource === "web") return { source: "web", plan: d.stored, checked: false };
  if (d.staff !== undefined) {
    const handle = staffPlanNow(d.staff, d.now);
    const plan: StoredPlan = { handle, period: null, checkedAt: new Date(d.now ?? Date.now()).toISOString(), cycleStart: null, cycleEnd: null, cancelAtEnd: false };
    // Saved only when it changes (set by staff, or the end date passed), so the SQL export rules follow.
    if (handle !== d.stored.handle) await d.save(plan);
    return { source: "staff", plan, checked: false };
  }
  if (!d.configured) return { source: "shopify", plan: { ...d.stored, handle: "free", period: null }, checked: false };
  const voided = confirmedBeforeUninstall(d.stored, d.lastUninstalledAt);
  if (!d.force && !voided && cacheFresh(d.stored, d.now)) return { source: "shopify", plan: d.stored, checked: false };
  let sub: ActiveSubscription;
  try {
    sub = await d.fetchSubscription();
  } catch (e) {
    const error = (e as Error).message;
    if (!voided) return { source: "shopify", plan: d.stored, checked: false, error };
    const plan = freePlan();
    await d.save(plan).catch(() => undefined);
    return { source: "shopify", plan, checked: false, error };
  }
  const plan = planFromSubscription(sub, new Date(d.now ?? Date.now()));
  await d.save(plan);
  return { source: "shopify", plan, checked: true };
}

/** What staff submit to set a custom-app store's plan: an end date is optional and must be in the future. */
export const staffPlanInput = z.object({
  shop: z.string().regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/),
  plan: z.enum(STAFF_PLAN_HANDLES),
  until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
}).refine((v) => !v.until || Date.parse(`${v.until}T23:59:59Z`) > Date.now(), { path: ["until"], message: "Choose a future end date." });
