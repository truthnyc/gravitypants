import { PLAN_LIMITS } from "./plans-config";

/** Storage add-ons need a real, current paying subscription, not just granted access. */
export function canBillStorage(paid: boolean, billing: {
  plan?: string | null;
  status?: string | null;
  current_period_end?: string | null;
  stripe_subscription_id?: string | null;
} | null, now = new Date()): boolean {
  const plan = (billing?.plan ?? "").replace(/_yearly$/, "");
  const current = billing?.status !== "canceled" || (!!billing.current_period_end && new Date(billing.current_period_end) > now);
  return paid && !!billing?.stripe_subscription_id && plan !== "free" && plan in PLAN_LIMITS && current;
}

export const STORAGE_PLAN_REQUIRED = "Extra storage needs a paid subscription. Choose a plan to add storage; your granted access stays unchanged.";