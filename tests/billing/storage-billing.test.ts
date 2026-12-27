import { describe, expect, it } from "vitest";
import { canBillStorage } from "@/lib/stillframe/storage-billing";

const now = new Date("2026-12-27T00:00:00Z");
describe("storage add-on billing", () => {
  it("requires a subscription even when staff granted paid access", () => {
    expect(canBillStorage(true, { plan: "trial", status: "trialing", stripe_subscription_id: null }, now)).toBe(false);
  });
  it("does not bill an old subscription beneath a staff grant", () => {
    expect(canBillStorage(true, { plan: "starter", status: "canceled", current_period_end: "2026-12-01T00:00:00Z", stripe_subscription_id: "sub_old" }, now)).toBe(false);
  });
  it("allows a current paying subscription, including the payer for a covered brand", () => {
    expect(canBillStorage(true, { plan: "team_yearly", status: "active", stripe_subscription_id: "sub_current" }, now)).toBe(true);
  });
  it("keeps a canceled subscription eligible until its paid period ends", () => {
    expect(canBillStorage(true, { plan: "starter", status: "canceled", current_period_end: "2027-01-01T00:00:00Z", stripe_subscription_id: "sub_current" }, now)).toBe(true);
  });
  it("never adds storage to Free or unknown plans", () => {
    expect(canBillStorage(false, { plan: "free", stripe_subscription_id: "sub_old" }, now)).toBe(false);
    expect(canBillStorage(true, { plan: "trial", stripe_subscription_id: "sub_old" }, now)).toBe(false);
    expect(canBillStorage(true, null, now)).toBe(false);
  });
});