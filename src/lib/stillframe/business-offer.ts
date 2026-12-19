import { BUSINESS_OFFER, COUPONS, PLAN_LIMITS, planById, tierOf } from "./plans-config";

const DAY = 86_400_000;
const team = planById("team");
const starter = planById("starter");

/** The two options, priced from the plan file and the BUSINESS_TO_TEAM coupon. */
export const OFFER = {
  teamNow: team.monthly - COUPONS.businessToTeam.amountOff,
  teamLater: team.monthly,
  teamMonths: COUPONS.businessToTeam.months,
  starter: starter.monthly,
} as const;

export const BUSINESS_BANNER = {
  title: "The Business plan has been retired.",
  body: `Move to Team for $${OFFER.teamNow}/month for ${OFFER.teamMonths} months (then $${OFFER.teamLater}), or to Starter at $${OFFER.starter}/month. You stay on Business until you choose.`,
  team: "Move to Team",
  starter: "Move to Starter",
} as const;

export const OFFER_LINES = {
  team: `Team adds ${PLAN_LIMITS.team.seats} seats, ${PLAN_LIMITS.team.exports} shared exports a month, ${PLAN_LIMITS.team.storageGb} GB, publishing to Shopify, Klaviyo, Meta Ads and Google Ads, Results reporting and HTML5 export.`,
  starter: `Starter has ${PLAN_LIMITS.starter.seats} seat, ${PLAN_LIMITS.starter.exports} exports a month, ${PLAN_LIMITS.starter.storageGb} GB, one named brand kit and Aimanté insights. That is fewer exports and less storage than you have now.`,
} as const;

export type OfferChoice = "team" | "starter";
export type OfferState = "not_sent" | "waiting" | "overdue" | "chose_team" | "chose_starter";

export function offerDeadline(sentAt: string | null | undefined): Date | null {
  return sentAt ? new Date(Date.parse(sentAt) + BUSINESS_OFFER.days * DAY) : null;
}

/** Whole days left to choose; 0 on the last day and after. Null before the offer is sent. */
export function offerDaysLeft(sentAt: string | null | undefined, now = Date.now()): number | null {
  const d = offerDeadline(sentAt);
  return d ? Math.max(0, Math.ceil((d.getTime() - now) / DAY)) : null;
}

/** Where a Business customer stands. "overdue" only flags them for staff: their plan never changes by itself. */
export function offerState(o: { sentAt?: string | null; choice?: string | null }, now = Date.now()): OfferState {
  if (o.choice === "team") return "chose_team";
  if (o.choice === "starter") return "chose_starter";
  const d = offerDeadline(o.sentAt);
  if (!d) return "not_sent";
  return now > d.getTime() ? "overdue" : "waiting";
}

/** The choice a plan change stands for, when it is a move away from Business to a plan on sale. */
export function businessChoice(fromPlan: string | null | undefined, toPlan: string | null | undefined): OfferChoice | null {
  if (tierOf(fromPlan) !== "business") return null;
  const to = tierOf(toPlan);
  return to === "team" || to === "starter" ? to : null;
}

type BillingLike = { plan?: string | null; comp?: boolean; inherited?: boolean; stripe_subscription_id?: string | null; business_banner_dismissed_at?: string | null };

/** Business customers who pay for the plan here can act on the offer; staff-given and covered plans cannot. */
export function canTakeOffer(b: BillingLike | null | undefined, canManage: boolean): boolean {
  return !!b && canManage && tierOf(b.plan) === "business" && !b.comp && !b.inherited && !!b.stripe_subscription_id;
}

export const showBusinessBanner = (b: BillingLike | null | undefined, canManage: boolean) => canTakeOffer(b, canManage) && !b?.business_banner_dismissed_at;

export const offerPriceId = (choice: OfferChoice) => (choice === "team" ? BUSINESS_OFFER.teamPriceId : BUSINESS_OFFER.starterPriceId);
