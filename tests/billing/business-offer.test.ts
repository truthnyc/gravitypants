import { describe, expect, it } from "vitest";
import { BUSINESS_BANNER, OFFER, businessChoice, canTakeOffer, offerDaysLeft, offerPriceId, offerState, showBusinessBanner } from "@/lib/stillframe/business-offer";
import { BUSINESS_OFFER } from "@/lib/stillframe/plans-config";
import { planSwitch } from "@/lib/stillframe/plan-change";
import { PLAN_NAMES } from "@/lib/stillframe/plan-map";

const DAY = 86_400_000;
const sent = "2027-01-01T00:00:00.000Z";
const at = (days: number) => Date.parse(sent) + days * DAY;

describe("Business offer", () => {
  it("offers Team at $49 for 6 months then $129, or Starter at $19", () => {
    expect(OFFER).toEqual({ teamNow: 49, teamLater: 129, teamMonths: 6, starter: 19 });
    expect(BUSINESS_BANNER.body).toBe("Move to Team for $49/month for 6 months (then $129), or to Starter at $19/month. You stay on Business until you choose.");
  });
  it("gives 30 days from the offer email, then only flags the customer", () => {
    expect(BUSINESS_OFFER.days).toBe(30);
    expect(offerState({ sentAt: null })).toBe("not_sent");
    expect(offerState({ sentAt: sent }, at(29))).toBe("waiting");
    expect(offerDaysLeft(sent, at(29))).toBe(1);
    expect(offerState({ sentAt: sent }, at(30))).toBe("waiting");
    expect(offerState({ sentAt: sent }, at(31))).toBe("overdue");
    expect(offerDaysLeft(sent, at(31))).toBe(0);
  });
  it("a choice wins over the deadline", () => {
    expect(offerState({ sentAt: sent, choice: "team" }, at(40))).toBe("chose_team");
    expect(offerState({ sentAt: sent, choice: "starter" }, at(2))).toBe("chose_starter");
  });
  it("records a choice only for a move from Business to Team or Starter", () => {
    expect(businessChoice("business", "team")).toBe("team");
    expect(businessChoice("business_yearly", "starter_yearly")).toBe("starter");
    expect(businessChoice("starter", "team")).toBeNull();
    expect(businessChoice("business", "business_yearly")).toBeNull();
  });
  it("uses the monthly prices, and the coupon applies only to Team monthly from Business", () => {
    expect(offerPriceId("team")).toBe("team_monthly");
    expect(offerPriceId("starter")).toBe("starter_monthly");
    for (const from of ["business_monthly", "business_yearly"]) {
      expect(planSwitch({ currentKey: from, targetKey: "team_monthly", people: 1, extraSeats: 0 })).toMatchObject({ ok: true, coupon: "businessToTeam" });
      expect(planSwitch({ currentKey: from, targetKey: "starter_monthly", people: 1, extraSeats: 0 })).toMatchObject({ ok: true, coupon: null });
    }
  });
  it("shows the banner only to people who can change a Business plan paid for here", () => {
    const b = { plan: "business", stripe_subscription_id: "sub_1" };
    expect(showBusinessBanner(b, true)).toBe(true);
    expect(showBusinessBanner(b, false)).toBe(false);
    expect(showBusinessBanner({ ...b, business_banner_dismissed_at: sent }, true)).toBe(false);
    expect(canTakeOffer({ ...b, business_banner_dismissed_at: sent }, true)).toBe(true);
    expect(showBusinessBanner({ ...b, comp: true }, true)).toBe(false);
    expect(showBusinessBanner({ ...b, inherited: true }, true)).toBe(false);
    for (const plan of ["starter", "team", "team_yearly", "simple", "trial"]) expect(showBusinessBanner({ ...b, plan }, true)).toBe(false);
  });
  it("labels the plan as legacy", () => {
    expect(PLAN_NAMES["business"]).toBe("Business (legacy)");
  });
});
