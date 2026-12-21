import { afterEach, describe, expect, it, vi } from "vitest";
import { limitsFor, pendingPlanText, planFromSubscription, resolveShopPlan, type StoredPlan } from "@/lib/shopify/app-pricing";
import { checkShopPlan } from "@/lib/shopify/app-pricing.server";
import { runComplianceWebhook } from "@/lib/shopify/compliance.server";

type Row = Record<string, unknown>;
/** A tiny in-memory stand-in for the database client: select/update/insert/upsert with eq filters. */
function fakeDb(tables: Record<string, Row[]>) {
  const from = (name: string) => {
    const rows = (tables[name] ??= []);
    const filters: [string, unknown][] = [];
    let patch: Row | null = null;
    const run = () => {
      const hit = rows.filter((r) => filters.every(([k, v]) => r[k] === v));
      if (patch) for (const r of hit) Object.assign(r, patch);
      return { data: hit, error: null };
    };
    const q = {
      select: () => q,
      update: (p: Row) => { patch = p; return q; },
      eq: (k: string, v: unknown) => { filters.push([k, v]); return q; },
      maybeSingle: async () => ({ data: run().data[0] ?? null, error: null }),
      single: async () => ({ data: run().data[0] ?? null, error: null }),
      insert: async (p: Row) => { rows.push({ ...p }); return { error: null }; },
      upsert: async (p: Row, o: { onConflict: string }) => {
        const old = rows.find((r) => r[o.onConflict] === p[o.onConflict]);
        if (old) Object.assign(old, p); else rows.push({ ...p });
        return { error: null };
      },
      then: (ok: (v: { data: Row[]; error: null }) => unknown) => Promise.resolve(run()).then(ok),
    };
    return q;
  };
  return { from } as unknown as Parameters<typeof checkShopPlan>[0]["admin"];
}

const SHOP = "demo.myshopify.com";
const cycle = { startTime: "2026-12-21T01:13:41Z", endTime: "2027-12-21T01:13:41Z" };
const starter = { billingPeriod: "ANNUAL", cancelAtEndOfCycle: false, trialEndsAt: null, currentBillingCycle: cycle, items: [{ handle: "starter" }] };
const paidTables = (app = "public") => ({
  shopify_shops: [{
    id: "shop-1", shop_domain: SHOP, app, workspace_id: "ws-1", shop_gid: "gid://shopify/Shop/456", billing_source: "shopify",
    uninstalled_at: null, last_uninstalled_at: null, plan_handle: "starter", billing_period: "ANNUAL", last_checked_at: new Date().toISOString(),
    plan_cycle_start: cycle.startTime, plan_cycle_end: cycle.endTime, plan_cancel_at_end: false, plan_pending_handle: "free",
    staff_plan: app === "custom" ? "team" : null, staff_plan_until: null,
  }] as Row[],
  workspace_billing: [{ workspace_id: "ws-1", environment: "shopify", plan: "starter_yearly", status: "active", current_period_start: cycle.startTime, current_period_end: cycle.endTime }] as Row[],
  shopify_compliance_requests: [] as Row[],
});
const uninstall = (admin: ReturnType<typeof fakeDb>, app: "public" | "custom" = "public") =>
  runComplianceWebhook(admin, { webhookId: `${app}:evt-1`, topic: "app/uninstalled", app, payload: { shop_domain: SHOP } });
function partner(answer: unknown, status = 200) {
  vi.stubEnv("SHOPIFY_PARTNER_ORG_ID", "test-org");
  vi.stubEnv("SHOPIFY_PARTNER_API_ACCESS_TOKEN", "test-token");
  vi.stubEnv("SHOPIFY_PUBLIC_APP_GID", "123");
  vi.stubEnv("SHOPIFY_PUBLIC_APP_HANDLE", "test-app");
  const fetch = vi.fn(async () => (status === 200 ? Response.json({ data: { activeSubscription: answer } }) : new Response("down", { status })));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
const ctx = (admin: ReturnType<typeof fakeDb>) => ({ shop: SHOP, app: "public" as const, ws: "ws-1", admin, accessToken: vi.fn() });
const saved: StoredPlan = { handle: "starter", period: "ANNUAL", checkedAt: "2026-12-21T01:14:00Z", cycleStart: cycle.startTime, cycleEnd: cycle.endTime, cancelAtEnd: false, pendingHandle: null };
const deps = { app: "public" as const, billingSource: "shopify" as const, configured: true, force: true };

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("(a) paid plan, uninstall, reinstall", () => {
  it("uninstall preserves the confirmed plan and mirrored allowance", async () => {
    const t = paidTables();
    await uninstall(fakeDb(t));
    expect(t.shopify_shops[0]).toMatchObject({ plan_handle: "starter", billing_period: "ANNUAL", plan_cycle_start: cycle.startTime, plan_cycle_end: cycle.endTime, plan_pending_handle: "free" });
    expect(t.shopify_shops[0]?.["uninstalled_at"]).toBeTruthy();
    expect(t.shopify_shops[0]?.["last_uninstalled_at"]).toBe(t.shopify_shops[0]?.["uninstalled_at"]);
    expect(t.workspace_billing[0]).toMatchObject({ plan: "starter_yearly", status: "active", current_period_end: cycle.endTime });
  });

  it("a reinstall asks Shopify afresh and lands on Free with 6 exports in total", async () => {
    const t = paidTables();
    const admin = fakeDb(t);
    await uninstall(admin);
    t.shopify_shops[0]!["uninstalled_at"] = null; // auth.ts on reinstall
    const fetch = partner(null);
    const result = await checkShopPlan(ctx(admin), true); // install/reinstall always forces a fresh lookup
    expect(fetch).toHaveBeenCalledOnce();
    expect(result.plan.handle).toBe("free");
    expect(limitsFor(result.plan.handle)).toMatchObject({ exports: 6, total: true, watermark: "after_first" });
    expect(t.shopify_shops[0]?.["plan_handle"]).toBe("free");
    expect(t.workspace_billing[0]).toMatchObject({ plan: "trial", status: "trialing" });
  });

  it("leaves a custom-app store's staff-set plan alone on uninstall", async () => {
    const t = paidTables("custom");
    await uninstall(fakeDb(t), "custom");
    expect(t.shopify_shops[0]).toMatchObject({ plan_handle: "starter", staff_plan: "team" });
    expect(t.workspace_billing[0]).toMatchObject({ plan: "starter_yearly", status: "active" });
  });
});

describe("(b) no subscription is a valid answer", () => {
  it.each([["null", null], ["the free plan", { ...starter, items: [{ handle: "free" }] }]])("%s overwrites a saved, freshly cached Starter with Free", async (_n, answer) => {
    const t = paidTables();
    const fetch = partner(answer);
    const result = await checkShopPlan(ctx(fakeDb(t)), true);
    expect(fetch).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ checked: true, plan: { handle: "free", pendingHandle: null } });
    expect(result.error).toBeUndefined();
    expect(t.shopify_shops[0]).toMatchObject({ plan_handle: "free", billing_period: null, plan_pending_handle: null });
    expect(t.workspace_billing[0]).toMatchObject({ plan: "trial", status: "trialing" });
  });
});

describe("(c) a failed Partner API call", () => {
  const down = async () => { throw new Error("Partner API failed (503)"); };
  it("keeps the last confirmed plan when there was no uninstall since", async () => {
    const save = vi.fn();
    const r = await resolveShopPlan({ ...deps, stored: saved, fetchSubscription: down, save });
    expect(r).toMatchObject({ plan: saved, checked: false, error: "Partner API failed (503)" });
    expect(save).not.toHaveBeenCalled();
  });
  it("keeps the confirmed paid plan on an API error even after uninstall and reinstall", async () => {
    const t = paidTables();
    const admin = fakeDb(t);
    await uninstall(admin);
    t.shopify_shops[0]!["uninstalled_at"] = null;
    partner(null, 503);
    const result = await checkShopPlan(ctx(admin), true);
    expect(result.plan.handle).toBe("starter");
    expect(t.workspace_billing[0]).toMatchObject({ plan: "starter_yearly", status: "active" });
  });
  it("a reinstall retains the paid plan when Shopify confirms cancellation at cycle end", async () => {
    const t = paidTables();
    const admin = fakeDb(t);
    await uninstall(admin);
    t.shopify_shops[0]!["uninstalled_at"] = null;
    partner({ ...starter, cancelAtEndOfCycle: true });
    const result = await checkShopPlan(ctx(admin), true);
    expect(result.plan).toMatchObject({ handle: "starter", cancelAtEnd: true, cycleEnd: cycle.endTime });
    expect(limitsFor(result.plan.handle)).toMatchObject({ exports: 10, total: false, watermark: "never" });
    expect(t.workspace_billing[0]).toMatchObject({ plan: "starter_yearly", cancel_at_period_end: true });
  });
  it("a real 5xx from Shopify keeps Starter in the database", async () => {
    const t = paidTables();
    partner(null, 503);
    const result = await checkShopPlan(ctx(fakeDb(t)), true);
    expect(result.plan.handle).toBe("starter");
    expect(result.error).toContain("503");
    expect(t.shopify_shops[0]?.["plan_handle"]).toBe("starter");
  });
});

describe("(d) a scheduled downgrade", () => {
  it("shows the change and keeps Starter's limits until the cycle ends", async () => {
    const t = paidTables();
    partner({ ...starter, pendingUpdate: { items: [{ handle: "free" }] } });
    const { plan } = await checkShopPlan(ctx(fakeDb(t)), true);
    expect(`Plan: ${limitsFor(plan.handle).name} — ${pendingPlanText(plan.pendingHandle, plan.cycleEnd)}`).toBe("Plan: Starter — changes to Free on Dec 21, 2027");
    expect(limitsFor(plan.handle)).toMatchObject({ exports: 10, total: false, watermark: "never" });
    expect(t.workspace_billing[0]).toMatchObject({ plan: "starter_yearly", status: "active" });
    expect(planFromSubscription({ ...starter, pendingUpdate: null }).pendingHandle).toBeNull();
  });
});
