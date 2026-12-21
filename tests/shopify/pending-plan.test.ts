import { afterEach, describe, expect, it, vi } from "vitest";
import { cacheFresh, subscriptionPlanText, limitsFor, pendingPlanText, planFromSubscription, resolveShopPlan } from "@/lib/shopify/app-pricing";
import { checkShopPlan } from "@/lib/shopify/app-pricing.server";

const end = "2027-01-21T00:00:00Z";
const subscription = {
  billingPeriod: "MONTHLY", cancelAtEndOfCycle: false, trialEndsAt: null,
  currentBillingCycle: { startTime: "2026-12-21T00:00:00Z", endTime: end },
  items: [{ handle: "starter" }], pendingUpdate: { items: [{ handle: "free" }] },
};
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("Shopify scheduled plan changes", () => {
  it("keeps Starter's 10 monthly, unwatermarked exports while Free is pending", () => {
    const plan = planFromSubscription(subscription);
    expect(plan).toMatchObject({ handle: "starter", pendingHandle: "free", cycleEnd: end });
    expect(limitsFor(plan.handle)).toMatchObject({ exports: 10, total: false, watermark: "never" });
    expect(pendingPlanText(plan.pendingHandle, plan.cycleEnd)).toBe("changes to Free on Jan 21, 2027");
  });

  it("keeps the scheduled display in cache, but rechecks at the billing boundary", () => {
    const before = Date.parse(end) - 1000;
    const plan = planFromSubscription(subscription, new Date(before));
    expect(cacheFresh(plan, before)).toBe(true);
    expect(cacheFresh(plan, Date.parse(end))).toBe(false);
  });

  it("uses the new active plan only when the Partner API confirms it", async () => {
    const plan = planFromSubscription(subscription, new Date(Date.parse(end) - 1000));
    const fetchSubscription = vi.fn(async () => null);
    const result = await resolveShopPlan({ app: "public", billingSource: "shopify", stored: plan, configured: true, now: Date.parse(end), fetchSubscription, save: vi.fn() });
    expect(fetchSubscription).toHaveBeenCalledOnce();
    expect(result.plan.handle).toBe("free");
    expect(limitsFor(result.plan.handle).exports).toBe(6);
    expect(result.plan.pendingHandle ?? null).toBeNull();
  });

  it("keeps Starter and the scheduled change if a fresh lookup fails", async () => {
    const stored = planFromSubscription(subscription);
    const save = vi.fn();
    const result = await resolveShopPlan({ app: "public", billingSource: "shopify", stored, configured: true, force: true, fetchSubscription: async () => { throw new Error("Unavailable"); }, save });
    expect(result.plan).toEqual(stored);
    expect(save).not.toHaveBeenCalled();
  });

  it("clears removed pending updates and never invents a date or unknown plan", () => {
    expect(planFromSubscription({ ...subscription, pendingUpdate: null }).pendingHandle).toBeNull();
    expect(planFromSubscription({ ...subscription, pendingUpdate: { items: [{ handle: "unknown" }] } }).pendingHandle).toBeNull();
    expect(pendingPlanText(null, end)).toBeNull();
    expect(pendingPlanText("free", null)).toBe("changes to Free at the next billing cycle");
  });

  it("queries and persists the pending handle without mirroring Free into allowances", async () => {
    vi.stubEnv("SHOPIFY_PARTNER_ORG_ID", "test-org");
    vi.stubEnv("SHOPIFY_PARTNER_API_ACCESS_TOKEN", "test-token");
    vi.stubEnv("SHOPIFY_PUBLIC_APP_GID", "123");
    vi.stubEnv("SHOPIFY_PUBLIC_APP_HANDLE", "test-app");
    const update = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
    const upsert = vi.fn().mockResolvedValue({ error: null });
    const row = { shop_gid: "gid://shopify/Shop/456", billing_source: "shopify", plan_handle: "starter", plan_pending_handle: "free", plan_cycle_end: end, last_checked_at: new Date().toISOString() };
    const chain = { eq: vi.fn(), single: vi.fn().mockResolvedValue({ data: row }) };
    chain.eq.mockReturnValue(chain);
    const admin = { from: vi.fn(() => ({ select: vi.fn(() => chain), update, upsert })) } as unknown as Parameters<typeof checkShopPlan>[0]["admin"];
    const fetch = vi.fn().mockResolvedValue(Response.json({ data: { activeSubscription: subscription } }));
    vi.stubGlobal("fetch", fetch);
    const ctx = { shop: "demo.myshopify.com", app: "public" as const, ws: "shop-workspace", admin, accessToken: vi.fn() };
    const result = await checkShopPlan(ctx, true);
    const body = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body));
    expect(body.query).toContain("pendingUpdate { items { handle } }");
    expect(result.plan).toMatchObject({ handle: "starter", pendingHandle: "free", cycleEnd: end });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ plan_handle: "starter", plan_pending_handle: "free" }));
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ plan: "starter", current_period_end: end }), { onConflict: "workspace_id" });
    fetch.mockClear();
    expect((await checkShopPlan(ctx)).plan.pendingHandle).toBe("free");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("Shopify subscription end display", () => {
  it("shows cancellation without removing Starter limits", () => {
    const plan = planFromSubscription({ ...subscription, pendingUpdate: null, cancelAtEndOfCycle: true });
    expect(subscriptionPlanText(plan)).toBe("ends on Jan 21, 2027. Choose a plan to keep it.");
    expect(limitsFor(plan.handle)).toMatchObject({ exports: 10, watermark: "never" });
    expect(cacheFresh(plan, Date.parse(end))).toBe(false);
  });
  it("shows the pending change when both flags are set", () => {
    expect(subscriptionPlanText(planFromSubscription({ ...subscription, cancelAtEndOfCycle: true }))).toBe("changes to Free on Jan 21, 2027");
  });
  it("shows Free with no ending message when the subscription is null", () => {
    const plan = planFromSubscription(null);
    expect(plan.handle).toBe("free");
    expect(subscriptionPlanText(plan)).toBeNull();
    expect(limitsFor(plan.handle).exports).toBe(6);
  });
});
