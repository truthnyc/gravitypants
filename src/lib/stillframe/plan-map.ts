import { PLANS, PRICE_PLANS, SALE_PLANS, SEAT_PRICE_IDS, STORAGE_ADDON } from "./plans-config";

/** Single source for how payment prices map to app plans, derived from the plan file. Used by the webhook, the portal and the billing checks. */
export const PLAN_BY_PRICE: Record<string, string> = Object.fromEntries(Object.entries(PRICE_PLANS).map(([price, v]) => [price, v.plan]));

export const PLAN_PRICE_KEYS = Object.keys(PLAN_BY_PRICE);

/** Prices offered for new purchases and plan switches (legacy plans are left out). */
export const SALE_PRICE_KEYS = PLAN_PRICE_KEYS.filter((k) => SALE_PLANS.some((p) => p.id === PRICE_PLANS[k]?.tier));

/** Prices that ride on a plan subscription without being a plan. */
export const ADDON_PRICE_KEYS: readonly string[] = [STORAGE_ADDON.priceId, ...SEAT_PRICE_IDS];

/** Every value workspace_billing.plan may hold (must match the database check). */
export const BILLING_PLAN_VALUES = ["trial", "none", ...Object.values(PLAN_BY_PRICE)];

export const PLAN_NAMES: Record<string, string> = Object.fromEntries(
  PLANS.flatMap((p) => [[p.id, p.name], ...(p.yearly != null ? [[`${p.id}_yearly`, `${p.name} Yearly`]] : [])]),
);

// Business is no longer sold: screens name it as the legacy plan it is.
PLAN_NAMES["business"] = "Business (legacy)";
PLAN_NAMES["business_yearly"] = "Business (legacy) Yearly";

export function mapStatus(s: string): string {
  if (s === "active" || s === "trialing") return "active";
  if (s === "past_due" || s === "unpaid" || s === "incomplete") return "past_due";
  return "canceled";
}

type Item = { quantity?: number | null; price?: { lookup_key?: string | null; metadata?: Record<string, string> | null } | null };
export const priceKeyOf = (i: Item | undefined | null): string => i?.price?.lookup_key || i?.price?.metadata?.["lovable_external_id"] || "";

/**
 * Reads a subscription's items. `plan` is undefined when no item carries a known plan price:
 * callers must then keep the customer's current plan and access, never remove it.
 */
export function readSubscriptionItems<T extends Item>(items: T[]) {
  const planItem = items.find((i) => PLAN_BY_PRICE[priceKeyOf(i)] != null);
  const planKey = priceKeyOf(planItem);
  const storageItem = items.find((i) => priceKeyOf(i) === STORAGE_ADDON.priceId);
  const seatItem = items.find((i) => SEAT_PRICE_IDS.includes(priceKeyOf(i)));
  const unknown = items.map(priceKeyOf).filter((k) => PLAN_BY_PRICE[k] == null && !ADDON_PRICE_KEYS.includes(k));
  return {
    planItem,
    plan: planItem ? PLAN_BY_PRICE[planKey] : undefined,
    tier: planItem ? PRICE_PLANS[planKey]?.tier : undefined,
    interval: planItem ? PRICE_PLANS[planKey]?.interval : undefined,
    storageItem,
    seatItem,
    storageUnits: Number(storageItem?.quantity ?? 0),
    extraSeats: Number(seatItem?.quantity ?? 0),
    unknown,
  };
}
