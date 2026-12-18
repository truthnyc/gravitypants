import { describe, expect, it } from "vitest";
import { COUPONS, PLAN_LIMITS, SALE_PLANS, SEAT_ADDON, couponFor, limitsFor, planById, seatPriceFor, tierOf } from "@/lib/stillframe/plans-config";
import { readSubscriptionItems } from "@/lib/stillframe/plan-map";
import { storageLimitFor } from "@/lib/stillframe/storage-limits";
import { planSwitch, seatChange, totalSeats } from "@/lib/stillframe/plan-change";
import { canUseWith, type Entitlements } from "@/lib/stillframe/plan";
import { statsAllowed } from "@/lib/directory/brand-stats";

const GB = 1024 ** 3;
const item = (key: string, quantity = 1) => ({ quantity, price: { lookup_key: key } });
const ent = (tier: string | null): Entitlements => ({ paid: tier != null, team: tier === "team", exports: null, tier });

describe("plan limits", () => {
  it("Free: 1 seat, 6 lifetime exports with the first clean, 1 GB, 1 lifetime product-link draft, no AI, no kits", () => {
    const f = PLAN_LIMITS.free;
    expect([f.seats, f.exports, f.exportsLifetime, f.cleanExports, f.storageGb, f.linkDrafts, f.linkDraftsLifetime]).toEqual([1, 6, true, 1, 1, 1, true]);
    expect([f.aiCopy, f.creativeBrief, f.namedKits, f.html5, f.insights, f.integrations]).toEqual([false, false, 0, false, false, false]);
  });
  it("Starter: $19/$190, 1 seat, 10 exports, 10 GB, 20 drafts, AI on, 1 kit, insights on, no HTML5 or integrations", () => {
    const s = PLAN_LIMITS.starter;
    expect([planById("starter").monthly, planById("starter").yearly]).toEqual([19, 190]);
    expect([s.seats, s.exports, s.storageGb, s.linkDrafts, s.namedKits]).toEqual([1, 10, 10, 20, 1]);
    expect([s.aiCopy, s.creativeBrief, s.insights, s.html5, s.integrations]).toEqual([true, true, true, false, false]);
  });
  it("Team: $129/$1,290, 5 seats, 150 shared exports, 50 GB, unlimited drafts and kits, everything on", () => {
    const t = PLAN_LIMITS.team;
    expect([planById("team").monthly, planById("team").yearly]).toEqual([129, 1290]);
    expect([t.seats, t.exports, t.storageGb, t.linkDrafts, t.namedKits]).toEqual([5, 150, 50, null, null]);
    expect([t.sharedKits, t.sharedTemplates, t.html5, t.insights, t.integrations, t.prioritySupport]).toEqual([true, true, true, true, true, true]);
  });
  it("Business (existing subscribers only): 30 exports, 20 GB, HTML5, named kits, insights", () => {
    const b = limitsFor("business_yearly");
    expect([b.exports, b.storageGb, b.html5, b.namedKits, b.insights, b.integrations]).toEqual([30, 20, true, null, true, false]);
    expect(SALE_PLANS.map((p) => p.id)).toEqual(["starter", "team"]);
  });
  it("storage and feature gates follow the plan file", () => {
    expect(storageLimitFor("starter")).toBe(10 * GB);
    expect(storageLimitFor("trial")).toBe(1 * GB);
    expect(storageLimitFor("business")).toBe(20 * GB);
    expect(tierOf("none")).toBe("free");
    expect(statsAllowed("starter")).toBe(true);
    expect(statsAllowed(null)).toBe(false);
    expect(canUseWith(ent("starter"), "html5")).toBe(false);
    expect(canUseWith(ent("starter"), "brand_stats")).toBe(true);
    expect(canUseWith(ent("starter"), "channels")).toBe(false);
    expect(canUseWith(ent(null), "ai_copy")).toBe(false);
  });
});

describe("payment handler mapping", () => {
  it("maps each plan price and reads seats and storage beside it", () => {
    const r = readSubscriptionItems([item("storage_10gb_monthly", 2), item("team_seat_yearly", 3), item("team_yearly")]);
    expect([r.plan, r.tier, r.interval, r.extraSeats, r.storageUnits]).toEqual(["team_yearly", "team", "year", 3, 2]);
    expect(readSubscriptionItems([item("business_monthly")]).plan).toBe("business");
  });
  it("an unknown price gives no plan, so the customer's current access is kept", () => {
    const r = readSubscriptionItems([item("mystery_price")]);
    expect(r.plan).toBeUndefined();
    expect(r.unknown).toEqual(["mystery_price"]);
  });
  it("a seat or storage item is never read as the plan", () => {
    expect(readSubscriptionItems([item("team_seat_monthly", 4)]).plan).toBeUndefined();
    expect(readSubscriptionItems([item("storage_10gb_monthly", 1)]).plan).toBeUndefined();
  });
});

describe("extra seats", () => {
  it("cost $19 a month or $190 a year and follow the Team interval", () => {
    expect([SEAT_ADDON.monthly.price, SEAT_ADDON.yearly.price]).toEqual([19, 190]);
    expect(seatPriceFor("month").priceId).toBe("team_seat_monthly");
    expect(seatChange({ planKey: "team_monthly", units: 2, people: 5 })).toEqual({ ok: true, priceId: "team_seat_monthly" });
    expect(seatChange({ planKey: "team_yearly", units: 2, people: 5 })).toEqual({ ok: true, priceId: "team_seat_yearly" });
    expect(totalSeats(2)).toBe(7);
  });
  it("are Team only", () => {
    expect(seatChange({ planKey: "starter_monthly", units: 1, people: 1 }).ok).toBe(false);
  });
  it("cannot drop below the people already on the team", () => {
    expect(seatChange({ planKey: "team_monthly", units: 1, people: 7 }).ok).toBe(false);
    expect(seatChange({ planKey: "team_monthly", units: 2, people: 7 }).ok).toBe(true);
    expect(seatChange({ planKey: "team_monthly", units: 0, people: 5 }).ok).toBe(true);
  });
});

describe("switching plans", () => {
  const base = { people: 1, extraSeats: 0 };
  it("Starter to Team and back is allowed", () => {
    expect(planSwitch({ ...base, currentKey: "starter_monthly", targetKey: "team_monthly" })).toMatchObject({ ok: true, coupon: null });
    expect(planSwitch({ ...base, currentKey: "team_monthly", targetKey: "starter_monthly" }).ok).toBe(true);
  });
  it("Business can never be chosen", () => {
    expect(planSwitch({ ...base, currentKey: "starter_monthly", targetKey: "business_monthly" }).ok).toBe(false);
    expect(planSwitch({ ...base, currentKey: "starter_monthly", targetKey: "simple_monthly" }).ok).toBe(false);
  });
  it("Team to Starter is refused while teammates or extra seats remain", () => {
    expect(planSwitch({ ...base, people: 3, currentKey: "team_monthly", targetKey: "starter_monthly" }).ok).toBe(false);
    expect(planSwitch({ ...base, extraSeats: 1, currentKey: "team_monthly", targetKey: "starter_monthly" }).ok).toBe(false);
  });
  it("moving Team between monthly and yearly moves extra seats to the matching seat price", () => {
    expect(planSwitch({ ...base, people: 6, extraSeats: 2, currentKey: "team_monthly", targetKey: "team_yearly" })).toMatchObject({ ok: true, seats: "swap", seatPriceId: "team_seat_yearly" });
  });
  it("Business to Team monthly gets BUSINESS_TO_TEAM; nothing else does", () => {
    expect(planSwitch({ ...base, currentKey: "business_monthly", targetKey: "team_monthly" })).toMatchObject({ ok: true, coupon: "businessToTeam" });
    expect(planSwitch({ ...base, currentKey: "business_monthly", targetKey: "team_yearly" })).toMatchObject({ ok: true, coupon: null });
    expect(planSwitch({ ...base, currentKey: "starter_monthly", targetKey: "team_monthly" })).toMatchObject({ ok: true, coupon: null });
  });
});

describe("coupons", () => {
  it("FOUNDING: $40 off forever, 250 uses, Starter yearly only", () => {
    expect(COUPONS.founding).toMatchObject({ id: "FOUNDING", amountOff: 40, duration: "forever", maxRedemptions: 250 });
    expect(couponFor("founding", "starter_yearly")?.id).toBe("FOUNDING");
    expect(couponFor("founding", "starter_monthly")).toBeNull();
    expect(couponFor("founding", "team_yearly")).toBeNull();
  });
  it("BUSINESS_TO_TEAM: $80 off for 6 months, Team monthly only, from Business", () => {
    expect(COUPONS.businessToTeam).toMatchObject({ id: "BUSINESS_TO_TEAM", amountOff: 80, duration: "repeating", months: 6 });
    expect(couponFor("businessToTeam", "team_monthly", "business")?.id).toBe("BUSINESS_TO_TEAM");
    expect(couponFor("businessToTeam", "team_yearly", "business")).toBeNull();
    expect(couponFor("businessToTeam", "team_monthly", "starter")).toBeNull();
  });
});
