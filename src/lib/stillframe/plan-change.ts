import { PRICE_PLANS, PLAN_LIMITS, SALE_PLANS, seatPriceFor, SEAT_ADDON, type CouponKey } from "./plans-config";

/** Pure rules for switching between Starter and Team and for extra Team seats. The server functions apply them. */

export type SwitchInput = {
  currentKey: string; // price the subscription is on, e.g. "starter_monthly"
  targetKey: string;
  /** People on the team plus pending invites. */
  people: number;
  extraSeats: number;
};
export type SwitchDecision =
  | { ok: true; seats: "none" | "swap"; seatPriceId: string | null; coupon: CouponKey | null }
  | { ok: false; error: string };

const onSale = (key: string) => SALE_PLANS.some((p) => p.id === PRICE_PLANS[key]?.tier);

export function planSwitch(i: SwitchInput): SwitchDecision {
  const from = PRICE_PLANS[i.currentKey];
  const to = PRICE_PLANS[i.targetKey];
  if (!to || !onSale(i.targetKey)) return { ok: false, error: "That plan isn't available." };
  if (!from) return { ok: false, error: "We couldn't read your current plan. Contact support and we'll switch it for you." };
  if (i.currentKey === i.targetKey) return { ok: false, error: "You're already on this plan." };
  if (from.tier === "team" && to.tier !== "team" && (i.people > 1 || i.extraSeats > 0)) {
    return { ok: false, error: "Remove your teammates and extra seats first. Starter has one seat." };
  }
  // Extra seats must be billed on the same interval as the Team plan.
  const swap = from.tier === "team" && to.tier === "team" && from.interval !== to.interval && i.extraSeats > 0;
  const coupon: CouponKey | null = from.tier === "business" && i.targetKey === "team_monthly" ? "businessToTeam" : null;
  return { ok: true, seats: swap ? "swap" : "none", seatPriceId: swap ? seatPriceFor(to.interval).priceId : null, coupon };
}

export type SeatInput = { planKey: string; units: number; people: number };
export type SeatDecision = { ok: true; priceId: string } | { ok: false; error: string };

/** Extra seats: Team only, on the seat price matching the Team interval, never below the people already on the team. */
export function seatChange(i: SeatInput): SeatDecision {
  const plan = PRICE_PLANS[i.planKey];
  if (!plan || plan.tier !== "team") return { ok: false, error: "Extra seats are part of the Team plan." };
  if (!Number.isInteger(i.units) || i.units < 0 || i.units > SEAT_ADDON.max) return { ok: false, error: `Choose between 0 and ${SEAT_ADDON.max} extra seats.` };
  const needed = Math.max(0, i.people - PLAN_LIMITS.team.seats);
  if (i.units < needed) {
    return { ok: false, error: `You have ${i.people} people on the team, including pending invites. Remove someone before removing seats.` };
  }
  return { ok: true, priceId: seatPriceFor(plan.interval).priceId };
}

export const totalSeats = (extraSeats: number) => PLAN_LIMITS.team.seats + Math.max(0, extraSeats);
