// App Store ("public" app) stores are billed only by Shopify: a gravitypants.com subscription never unlocks
// paid features there. Runs the real migration and the real SQL export rules in an in-memory database.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { limitsFor, resolveShopPlan, type StoredPlan } from "@/lib/shopify/app-pricing";

const DIR = "drizzle/migrations";
const migration = readdirSync(DIR).find((f) => f.endsWith("shopify_public_app_billing_separation.sql"));
const rules = readFileSync(`${DIR}/0097_three_plan_limits_seats_link_drafts.sql`, "utf8");
const exportStatus = rules.slice(rules.indexOf("CREATE OR REPLACE FUNCTION private.export_status"), rules.indexOf("CREATE OR REPLACE FUNCTION private.record_export"));

const db = new PGlite();
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const WEB = "11111111-1111-4111-8111-111111111111"; // the person's paid website workspace (Team)
const PUB_FREE = "22222222-2222-4222-8222-222222222222"; // App Store store, no Shopify subscription
const PUB_STARTER = "33333333-3333-4333-8333-333333333333"; // App Store store on Shopify Starter
const CUSTOM = "44444444-4444-4444-8444-444444444444"; // custom-app store, staff-set Team
const CUSTOM_WEB = "55555555-5555-4555-8555-555555555555"; // custom-app store using the person's website plan

type Status = { allowed: boolean; reason: string | null; used?: number; limit?: number; trial?: boolean; watermark?: boolean };
const status = async (ws: string) => (await db.query<{ s: Status }>("SELECT private.export_status($1) AS s", [ws])).rows[0]!.s;
const source = async (ws: string) => (await db.query<{ s: string }>("SELECT private.billing_source_core($1) AS s", [ws])).rows[0]!.s;
const use = (ws: string, n: number) => db.exec(`INSERT INTO export_usage(workspace_id) SELECT '${ws}' FROM generate_series(1, ${n})`);

beforeAll(async () => {
  expect(migration).toBeTruthy();
  expect(exportStatus).toContain("private.export_status");
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE SCHEMA private;
    CREATE TABLE workspaces(id uuid PRIMARY KEY, owner_id uuid, suspended_at timestamptz);
    CREATE TABLE workspace_members(workspace_id uuid, user_id uuid);
    CREATE TABLE plans(id text PRIMARY KEY, seats int, amount_cents int, monthly_exports int);
    CREATE TABLE plan_limits(tier text PRIMARY KEY, exports int, clean_exports int);
    CREATE TABLE workspace_billing(workspace_id uuid PRIMARY KEY, plan text, status text, comp_plan text, comp_until timestamptz,
      current_period_start timestamptz, current_period_end timestamptz, extra_exports int NOT NULL DEFAULT 0,
      referral_credits int NOT NULL DEFAULT 0, grandfathered_exports int, stripe_subscription_id text);
    CREATE TABLE export_usage(workspace_id uuid, created_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE shopify_shops(shop_domain text PRIMARY KEY, workspace_id uuid, app text NOT NULL DEFAULT 'public',
      billing_source text NOT NULL DEFAULT 'shopify', linked_user_id uuid, updated_at timestamptz);
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role' $$;
    CREATE FUNCTION public.is_workspace_member(text) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$;
    CREATE FUNCTION public.has_support_session(text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.has_role(uuid, text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION public.billing_covered(uuid) RETURNS SETOF uuid LANGUAGE sql AS $$ SELECT $1 $$;
    CREATE FUNCTION private.billing_source_core(_ws uuid) RETURNS uuid LANGUAGE sql AS $$ SELECT _ws $$;
    CREATE FUNCTION public.billing_source(_ws uuid) RETURNS uuid LANGUAGE sql AS $$ SELECT private.billing_source_core(_ws) $$;
    INSERT INTO plans VALUES ('starter', 1, 1900, 10), ('team', 5, 12900, 150);
    INSERT INTO plan_limits VALUES ('free', 6, 1);
  `);
  await db.exec(readFileSync(`${DIR}/${migration}`, "utf8"));
  await db.exec(exportStatus);
  await db.exec(`
    INSERT INTO workspaces(id, owner_id) VALUES ('${WEB}', '${USER}'), ('${PUB_FREE}', null), ('${PUB_STARTER}', null), ('${CUSTOM}', null), ('${CUSTOM_WEB}', null);
    INSERT INTO workspace_members VALUES ('${WEB}', '${USER}');
    INSERT INTO workspace_billing(workspace_id, plan, status, current_period_start, current_period_end, stripe_subscription_id) VALUES
      ('${WEB}', 'team', 'active', now() - interval '1 day', now() + interval '29 days', 'sub_test'),
      ('${PUB_FREE}', 'trial', 'trialing', null, null, null),
      ('${PUB_STARTER}', 'starter', 'active', now() - interval '1 day', now() + interval '29 days', null),
      ('${CUSTOM}', 'team', 'active', null, null, null),
      ('${CUSTOM_WEB}', 'trial', 'trialing', null, null, null);
    INSERT INTO shopify_shops(shop_domain, workspace_id, app, linked_user_id) VALUES
      ('pub-free.myshopify.com', '${PUB_FREE}', 'public', '${USER}'),
      ('pub-starter.myshopify.com', '${PUB_STARTER}', 'public', '${USER}'),
      ('custom.myshopify.com', '${CUSTOM}', 'custom', null),
      ('custom-web.myshopify.com', '${CUSTOM_WEB}', 'custom', '${USER}');
  `);
}, 30000);
beforeEach(async () => db.exec("DELETE FROM export_usage"));
afterAll(async () => db.close());

describe("App Store stores never use a website subscription (SQL export rules)", () => {
  it("never marks an App Store store as billed through the website, even when its person has a paid website plan", async () => {
    const rows = (await db.query<{ shop_domain: string; billing_source: string }>("SELECT shop_domain, billing_source FROM shopify_shops ORDER BY 1")).rows;
    expect(Object.fromEntries(rows.map((r) => [r.shop_domain, r.billing_source]))).toEqual({
      "custom-web.myshopify.com": "web", "custom.myshopify.com": "shopify", "pub-free.myshopify.com": "shopify", "pub-starter.myshopify.com": "shopify",
    });
  });
  it("no Shopify plan + paid website plan → Free limits: 6 exports in total, only the first without a watermark", async () => {
    // Even a store row left on "web" from before this change stays on its own allowance.
    await db.exec("ALTER TABLE shopify_shops DISABLE TRIGGER shopify_shops_billing; UPDATE shopify_shops SET billing_source = 'web' WHERE app = 'public'; ALTER TABLE shopify_shops ENABLE TRIGGER shopify_shops_billing;");
    expect(await source(PUB_FREE)).toBe(PUB_FREE);
    expect(await status(PUB_FREE)).toMatchObject({ allowed: true, limit: 6, used: 0, trial: true, watermark: false });
    await use(PUB_FREE, 1);
    expect(await status(PUB_FREE)).toMatchObject({ allowed: true, limit: 6, used: 1, watermark: true });
    await use(PUB_FREE, 5);
    expect(await status(PUB_FREE)).toMatchObject({ allowed: false, reason: "limit_reached", limit: 6, used: 6 });
  });
  it("Shopify Starter → 10 a month without a watermark, whatever the website plan", async () => {
    expect(await source(PUB_STARTER)).toBe(PUB_STARTER);
    const s = await status(PUB_STARTER);
    expect(s).toMatchObject({ allowed: true, limit: 10, used: 0 });
    expect(s.watermark).toBeUndefined();
    expect(s.trial).toBeUndefined();
    await use(PUB_STARTER, 10);
    expect(await status(PUB_STARTER)).toMatchObject({ allowed: false, reason: "limit_reached", limit: 10, used: 10 });
  });
  it("custom-app stores are unchanged: a staff-set Team plan gives 150, and web billing still follows the website plan", async () => {
    expect(await source(CUSTOM)).toBe(CUSTOM);
    expect(await status(CUSTOM)).toMatchObject({ allowed: true, limit: 150 });
    expect(await source(CUSTOM_WEB)).toBe(WEB);
    expect(await status(CUSTOM_WEB)).toMatchObject({ allowed: true, limit: 150 });
  });
  it("the website workspace keeps its own paid plan and allowance", async () => {
    await use(PUB_FREE, 6);
    expect(await source(WEB)).toBe(WEB);
    expect(await status(WEB)).toMatchObject({ allowed: true, limit: 150, used: 0 });
  });
});

describe("App Store stores never use a website subscription (plan lookup)", () => {
  const free: StoredPlan = { handle: "free", period: null, checkedAt: null, cycleStart: null, cycleEnd: null, cancelAtEnd: false };
  const sub = (handle: string) => ({ billingPeriod: "MONTHLY", cancelAtEndOfCycle: false, trialEndsAt: null, currentBillingCycle: { startTime: "2026-12-01T00:00:00Z", endTime: "2027-01-01T00:00:00Z" }, items: [{ handle }] });
  it("asks Shopify even when the store is marked web-billed, and no subscription means Free", async () => {
    const fetchSubscription = vi.fn(async () => null);
    const save = vi.fn(async () => undefined);
    const r = await resolveShopPlan({ app: "public", billingSource: "web", stored: { ...free, handle: "team" }, configured: true, fetchSubscription, save });
    expect(fetchSubscription).toHaveBeenCalledOnce();
    expect(r).toMatchObject({ source: "shopify", checked: true, plan: { handle: "free" } });
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ handle: "free" }));
    expect(limitsFor(r.plan.handle)).toMatchObject({ exports: 6, total: true, watermark: "after_first" });
  });
  it("a Shopify Starter subscription gives Starter limits regardless of the website plan", async () => {
    const r = await resolveShopPlan({ app: "public", billingSource: "web", stored: free, configured: true, fetchSubscription: async () => sub("starter"), save: vi.fn(async () => undefined) });
    expect(r).toMatchObject({ source: "shopify", plan: { handle: "starter" } });
    expect(limitsFor(r.plan.handle)).toMatchObject({ exports: 10, total: false, watermark: "never" });
  });
  it("custom-app stores are unchanged: staff plan without web billing, website plan with it", async () => {
    const fetchSubscription = vi.fn(async () => null);
    const staff = { plan: "team", until: null };
    const a = await resolveShopPlan({ app: "custom", billingSource: "shopify", stored: { ...free, handle: "team" }, configured: true, fetchSubscription, save: vi.fn(async () => undefined), staff });
    expect(a).toMatchObject({ source: "staff", plan: { handle: "team" } });
    const b = await resolveShopPlan({ app: "custom", billingSource: "web", stored: free, configured: true, fetchSubscription, save: vi.fn(async () => undefined), staff });
    expect(b.source).toBe("web");
    expect(fetchSubscription).not.toHaveBeenCalled();
  });
});
