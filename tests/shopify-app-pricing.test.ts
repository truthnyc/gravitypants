import { describe, expect, it, vi } from "vitest";
import { staffPlanInput, staffPlanNow, SHOPIFY_PLAN_HANDLES, appPlanFor, isPlanHandle, limitsFor, planFromSubscription, pricingPlansUrl, resolveShopPlan, type StoredPlan } from "@/lib/shopify/app-pricing";
import { PLAN_LIMITS } from "@/lib/stillframe/plans-config";

const free: StoredPlan = { handle: "free", period: null, checkedAt: null, cycleStart: null, cycleEnd: null, cancelAtEnd: false };
const sub = (handle: string, billingPeriod = "MONTHLY") => ({ billingPeriod, cancelAtEndOfCycle: false, trialEndsAt: null, currentBillingCycle: { startTime: "2026-10-01T00:00:00Z", endTime: "2026-11-01T00:00:00Z" }, items: [{ handle }] });

describe("Shopify plan handles", () => {
  it("map to the same limits as gravitypants.com", () => {
    expect(limitsFor("free")).toMatchObject({ exports: 6, total: true, watermark: "after_first", seats: 1 });
    expect(limitsFor("simple")).toMatchObject({ exports: 10, watermark: "never", seats: 1 });
    expect(limitsFor("business")).toMatchObject({ exports: 30, watermark: "never", seats: 1 });
    expect(limitsFor("team")).toMatchObject({ exports: 150, watermark: "never", seats: 5 });
  });
  it("sells exactly the App Store listing's plans; a Starter subscription is honoured", () => {
    expect(SHOPIFY_PLAN_HANDLES).toEqual(["free", "starter", "team"]);
    expect(planFromSubscription(sub("starter")).handle).toBe("starter");
    expect(appPlanFor("starter", "ANNUAL")).toBe("starter_yearly");
    expect(planFromSubscription(sub("team")).handle).toBe("team");
  });
  it("the listing's limits come from the one plan config, keyed by handle", () => {
    expect(PLAN_LIMITS.free).toMatchObject({ exports: 6, exportsLifetime: true, cleanExports: 1, linkDrafts: 1, linkDraftsLifetime: true, seats: 1, storageGb: 1, aiCopy: false, namedKits: 0 });
    expect(PLAN_LIMITS.starter).toMatchObject({ exports: 10, exportsLifetime: false, cleanExports: null, aiCopy: true, namedKits: 1, storageGb: 10, seats: 1 });
    expect(PLAN_LIMITS.starter.linkDrafts).not.toBe(0);
    expect(PLAN_LIMITS.team).toMatchObject({ exports: 150, exportsLifetime: false, cleanExports: null, seats: 5, namedKits: null, sharedKits: true, storageGb: 50 });
    for (const h of SHOPIFY_PLAN_HANDLES) expect(limitsFor(h)).toMatchObject({ exports: PLAN_LIMITS[h].exports, seats: PLAN_LIMITS[h].seats, total: PLAN_LIMITS[h].exportsLifetime });
    expect(limitsFor("starter").watermark).toBe("never");
  });
  it("Simple and Business are retired there too: not sold, but existing shops keep them", () => {
    expect(isPlanHandle("business")).toBe(true);
    expect(planFromSubscription(sub("business")).handle).toBe("business");
    expect(isPlanHandle("simple")).toBe(true);
    expect(isPlanHandle("nope")).toBe(false);
    expect(planFromSubscription(sub("simple")).handle).toBe("simple");
    expect(appPlanFor("simple", "MONTHLY")).toBe("simple");
  });
  it("map to the web billing plans by period", () => {
    expect(appPlanFor("free")).toBe("trial");
    expect(appPlanFor("simple", "MONTHLY")).toBe("simple");
    expect(appPlanFor("business", "ANNUAL")).toBe("business_yearly");
    expect(appPlanFor("team", "YEARLY")).toBe("team_yearly");
  });
  it("treats a null subscription as free", () => {
    expect(planFromSubscription(null).handle).toBe("free");
  });
  it("builds the hosted plan page URL from the myshopify prefix", () => {
    expect(pricingPlansUrl("gravity-pants-test.myshopify.com", "gravity-pants")).toBe("https://admin.shopify.com/store/gravity-pants-test/charges/gravity-pants/pricing_plans");
  });
});

describe("resolveShopPlan", () => {
  it("skips the Partner API for a custom-app store on web billing", async () => {
    const fetchSubscription = vi.fn();
    const r = await resolveShopPlan({ app: "custom", billingSource: "web", stored: free, configured: true, fetchSubscription, save: vi.fn() });
    expect(fetchSubscription).not.toHaveBeenCalled();
    expect(r.source).toBe("web");
  });
  it("does not downgrade a cached paid plan on error", async () => {
    const paid: StoredPlan = { ...free, handle: "business", period: "MONTHLY", checkedAt: "2020-01-01T00:00:00Z" };
    const save = vi.fn();
    const r = await resolveShopPlan({ app: "public", billingSource: "shopify", stored: paid, configured: true, fetchSubscription: () => Promise.reject(new Error("throttled")), save });
    expect(r.plan.handle).toBe("business");
    expect(save).not.toHaveBeenCalled();
  });
  it("uses the cache for 5 minutes unless forced", async () => {
    const paid: StoredPlan = { ...free, handle: "simple", checkedAt: new Date().toISOString() };
    const fetchSubscription = vi.fn(async () => sub("team"));
    expect((await resolveShopPlan({ app: "public", billingSource: "shopify", stored: paid, configured: true, fetchSubscription, save: vi.fn() })).plan.handle).toBe("simple");
    expect((await resolveShopPlan({ app: "public", billingSource: "shopify", stored: paid, configured: true, fetchSubscription, save: vi.fn(), force: true })).plan.handle).toBe("team");
  });
  it("behaves as free when billing isn't configured", async () => {
    const fetchSubscription = vi.fn();
    const r = await resolveShopPlan({ app: "public", billingSource: "shopify", stored: free, configured: false, fetchSubscription, save: vi.fn() });
    expect(r.plan.handle).toBe("free");
    expect(fetchSubscription).not.toHaveBeenCalled();
  });
});

describe("staff-set plans for custom-app stores", () => {
  const now = Date.parse("2026-12-19T12:00:00Z");
  const run = (staff: { plan: string | null; until: string | null }, stored = free) => {
    const fetchSubscription = vi.fn(async () => null);
    const save = vi.fn(async () => undefined);
    return resolveShopPlan({ app: "custom", billingSource: "shopify", stored, configured: true, fetchSubscription, save, staff, now }).then((r) => ({ r, fetchSubscription, save }));
  };
  it("Team with no end date stays Team and Shopify is never asked", async () => {
    const { r, fetchSubscription, save } = await run({ plan: "team", until: null });
    expect(r).toMatchObject({ source: "staff", plan: { handle: "team" } });
    expect(fetchSubscription).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalledOnce();
    expect(limitsFor("team").exports).toBe(150);
  });
  it("returns to Free once the end date passes", async () => {
    expect(staffPlanNow({ plan: "starter", until: "2026-12-20T00:00:00Z" }, now)).toBe("starter");
    const { r, save } = await run({ plan: "starter", until: "2026-12-18T00:00:00Z" }, { ...free, handle: "starter" });
    expect(r.plan.handle).toBe("free");
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ handle: "free" }));
  });
  it("no staff plan means Free, and an unchanged plan is not saved again", async () => {
    const { r, save } = await run({ plan: null, until: null });
    expect(r).toMatchObject({ source: "staff", plan: { handle: "free" } });
    expect(save).not.toHaveBeenCalled();
  });
  it("Starter carries the Starter limits", () => {
    expect(limitsFor("starter")).toMatchObject({ name: "Starter", exports: 10, watermark: "never" });
    expect(appPlanFor("starter")).toBe("starter");
  });
  it("only Free, Starter or Team with an optional future end date can be set", () => {
    expect(staffPlanInput.safeParse({ shop: "a-b.myshopify.com", plan: "team", until: null }).success).toBe(true);
    expect(staffPlanInput.safeParse({ shop: "a-b.myshopify.com", plan: "business", until: null }).success).toBe(false);
    expect(staffPlanInput.safeParse({ shop: "a-b.myshopify.com", plan: "team", until: "2020-01-01" }).success).toBe(false);
    expect(staffPlanInput.safeParse({ shop: "evil.com", plan: "team", until: null }).success).toBe(false);
  });
});
