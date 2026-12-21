import { afterEach, describe, expect, it, vi } from "vitest";
import { refreshShopSubscription } from "@/lib/shopify/app-pricing.server";

const app = { id: "public" as const, apiKey: "test-key", secret: "test-secret" };
function store(row: Record<string, unknown> | null) {
  const update = vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: null }) }));
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const eq = vi.fn();
  const chain = { eq, maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }), single: vi.fn().mockResolvedValue({ data: row, error: null }) };
  eq.mockReturnValue(chain);
  const from = vi.fn(() => ({ select: vi.fn(() => chain), update, upsert }));
  const admin = { from } as unknown as Parameters<typeof refreshShopSubscription>[0];
  return { admin, update, upsert, eq };
}
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("subscription webhook plan refresh", () => {
  it("bypasses a fresh paid-plan cache and saves only the Partner API answer", async () => {
    vi.stubEnv("SHOPIFY_PARTNER_ORG_ID", "test-org");
    vi.stubEnv("SHOPIFY_PARTNER_API_ACCESS_TOKEN", "test-token");
    vi.stubEnv("SHOPIFY_PUBLIC_APP_GID", "123");
    vi.stubEnv("SHOPIFY_PUBLIC_APP_HANDLE", "test-app");
    const s = store({
      app: "public", workspace_id: "test-workspace", shop_gid: "gid://shopify/Shop/456",
      uninstalled_at: null, billing_source: "shopify", plan_handle: "team",
      billing_period: "MONTHLY", last_checked_at: new Date().toISOString(),
    });
    const fetch = vi.fn().mockResolvedValue(Response.json({ data: { activeSubscription: {
      billingPeriod: "MONTHLY", cancelAtEndOfCycle: false, trialEndsAt: null,
      currentBillingCycle: { startTime: "2026-12-21T00:00:00Z", endTime: "2027-01-21T00:00:00Z" },
      items: [{ handle: "starter" }],
    } } }));
    vi.stubGlobal("fetch", fetch);
    await refreshShopSubscription(s.admin, "demo.myshopify.com", app);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, options] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://partners.shopify.com/test-org/api/2026-07/graphql.json");
    const query = JSON.parse(String(options.body));
    expect(query.query).toContain("activeSubscription(appId: $appId, shopId: $shopId)");
    expect(query.variables).toEqual({ appId: "gid://shopify/App/123", shopId: "gid://shopify/Shop/456" });
    expect(s.eq).toHaveBeenCalledWith("app", "public");
    expect(s.update).toHaveBeenCalledWith(expect.objectContaining({ plan_handle: "starter" }));
    expect(s.upsert).toHaveBeenCalledWith(expect.objectContaining({ workspace_id: "test-workspace", plan: "starter" }), { onConflict: "workspace_id" });
  });
  it.each([null, { app: "public", uninstalled_at: "2026-12-20" }])("leaves unknown or uninstalled shops untouched", async (row) => {
    const s = store(row);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await refreshShopSubscription(s.admin, "demo.myshopify.com", app);
    expect(fetch).not.toHaveBeenCalled();
    expect(s.update).not.toHaveBeenCalled();
    expect(s.upsert).not.toHaveBeenCalled();
  });
  it("keeps custom-app shops staff-managed without a subscription lookup", async () => {
    const s = store({ app: "custom", workspace_id: "test-workspace", uninstalled_at: null });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await refreshShopSubscription(s.admin, "demo.myshopify.com", { ...app, id: "custom" });
    expect(fetch).not.toHaveBeenCalled();
    expect(s.update).not.toHaveBeenCalled();
  });
});