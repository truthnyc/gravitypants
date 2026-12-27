import { describe, expect, it } from "vitest";
import { planChoice } from "@/lib/stillframe/plan-choice";

const now = new Date("2026-12-27T00:00:00Z");

describe("where choosing a plan leads", () => {
  it("sends a brand with a staff-granted plan and no paid plan to checkout", () => {
    expect(planChoice({ plan: "team", paid_plan: "trial", status: "active", current_period_end: "2028-01-14T00:00:00Z", stripe_subscription_id: null, comp: true, inherited: false }, now)).toBe("checkout");
    expect(planChoice({ plan: "team", paid_plan: "none", status: "active", current_period_end: "2028-01-14T00:00:00Z", stripe_subscription_id: "sub_old", comp: true }, now)).toBe("checkout");
  });
  it("keeps a staff-granted plan over a paid plan in billing management", () => {
    expect(planChoice({ plan: "team", paid_plan: "starter", status: "active", current_period_end: "2028-01-14T00:00:00Z", stripe_subscription_id: "sub_1", comp: true }, now)).toBe("manage");
  });
  it("switches a plan paid for here in place", () => {
    expect(planChoice({ plan: "starter", status: "active", stripe_subscription_id: "sub_1" }, now)).toBe("switch");
  });
  it("sends a brand covered by another brand's plan to billing management", () => {
    expect(planChoice({ plan: "team", status: "active", stripe_subscription_id: "sub_1", inherited: true }, now)).toBe("manage");
  });
  it("sends Free, no plan and ended plans to checkout", () => {
    expect(planChoice(null, now)).toBe("checkout");
    expect(planChoice({ plan: "trial", status: "trialing" }, now)).toBe("checkout");
    expect(planChoice({ plan: "none", status: "canceled", stripe_subscription_id: "sub_old" }, now)).toBe("checkout");
    expect(planChoice({ plan: "starter", status: "canceled", current_period_end: "2026-11-01T00:00:00Z", stripe_subscription_id: "sub_old" }, now)).toBe("checkout");
  });
});
