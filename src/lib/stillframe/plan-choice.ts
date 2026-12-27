/** Where "Choose a plan" leads for the brand someone is working in. One rule for Pricing and the in-app plan cards. */
export type PlanChoice = "checkout" | "switch" | "manage";

type ChoiceBilling = {
  plan?: string | null;
  /** The plan the brand itself pays for, present when a staff-granted plan sits on top of it. */
  paid_plan?: string | null;
  status?: string | null;
  current_period_end?: string | null;
  stripe_subscription_id?: string | null;
  inherited?: boolean;
  comp?: boolean;
};

const unpaid = (plan: string | null | undefined) => !plan || plan === "trial" || plan === "none";

export function planChoice(b: ChoiceBilling | null | undefined, now = new Date()): PlanChoice {
  const paid = !!b && !unpaid(b.plan) && (b.status !== "canceled" || (!!b.current_period_end && new Date(b.current_period_end) > now));
  if (!b || !paid) return "checkout";
  // A plan another brand pays for is changed where it is billed.
  if (b.inherited) return "manage";
  // A staff-granted plan with nothing paid underneath has no billing to manage: buying one starts a new subscription.
  if (b.comp) return unpaid(b.paid_plan) ? "checkout" : "manage";
  // A plan paid for here switches in place with a prorated charge.
  return b.stripe_subscription_id ? "switch" : "manage";
}
