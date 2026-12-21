// Reads the shop's Shopify App Pricing subscription from the Partner API and mirrors it into the shop
// workspace's workspace_billing row, so SQL export_status/record_export apply the web plan rules unchanged.
// We never create charges here.
import { adminGraphql } from "./shopify.server";
import type { ShopifyApp, ShopifyAppId } from "./apps.server";
import { appPlanFor, appGid, freePlan, isStoredHandle, pricingPlansUrl, resolveShopPlan, type ActiveSubscription, type StoredPlan } from "./app-pricing";

type Ctx = { shop: string; app: ShopifyAppId; ws: string; admin: typeof import("@/integrations/supabase/client.server").supabaseAdmin; accessToken: () => Promise<string> };

const PARTNER_VERSION = "2026-07";
const QUERY = `query ActiveSubscription($appId: ID!, $shopId: ID!) { activeSubscription(appId: $appId, shopId: $shopId) { billingPeriod cancelAtEndOfCycle trialEndsAt currentBillingCycle { startTime endTime } items { handle } pendingUpdate { items { handle } } } }`;

// Each app has its own Partner app id and App Pricing handle; the Partner organisation and token are shared.
const APP_ENV: Record<ShopifyAppId, { gid: string; handle: string }> = {
  public: { gid: "SHOPIFY_PUBLIC_APP_GID", handle: "SHOPIFY_PUBLIC_APP_HANDLE" },
  custom: { gid: "SHOPIFY_APP_GID", handle: "SHOPIFY_APP_HANDLE" },
};

/** Billing settings of one app; `appId` is the form the subscription lookup accepts (`gid://shopify/App/<id>`). An app without its own id and handle is "not configured": its stores keep
 *  their last confirmed plan and never read another app's subscription. */
export function partnerConfig(app: ShopifyAppId, env: Record<string, string | undefined> = process.env) {
  const org = env["SHOPIFY_PARTNER_ORG_ID"];
  const token = env["SHOPIFY_PARTNER_API_ACCESS_TOKEN"];
  // The subscription lookup only accepts the gid://shopify/App form, whichever form the setting was saved in.
  const appId = appGid(env[APP_ENV[app].gid], "shopify") ?? undefined;
  const appHandle = env[APP_ENV[app].handle];
  return { org, token, appId, appHandle, configured: Boolean(org && token && appId && appHandle) };
}

// Partner API allows 4 requests/second; space calls within this isolate.
let nextSlot = 0;
async function throttle() {
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + 260;
  if (wait) await new Promise((r) => setTimeout(r, wait));
}

async function partnerQuery(app: ShopifyAppId, appId: string, shopId: string): Promise<ActiveSubscription> {
  const { org, token } = partnerConfig(app);
  for (let attempt = 0; attempt < 2; attempt++) {
    await throttle();
    const res = await fetch(`https://partners.shopify.com/${org}/api/${PARTNER_VERSION}/graphql.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token! },
      body: JSON.stringify({ query: QUERY, variables: { appId, shopId } }),
    });
    const json = (await res.json().catch(() => null)) as { data?: { activeSubscription: ActiveSubscription }; errors?: { message?: string; extensions?: { code?: string } }[] } | null;
    const throttled = res.status === 429 || json?.errors?.some((e) => e.extensions?.code === "THROTTLED");
    if (throttled && attempt === 0) { await new Promise((r) => setTimeout(r, 1000)); continue; }
    if (!res.ok || !json || json.errors?.length || !json.data) throw new Error(`Partner API failed (${res.status}) ${JSON.stringify(json?.errors ?? "").slice(0, 200)}`);
    return json.data.activeSubscription ?? null;
  }
  throw new Error("Partner API throttled");
}

async function shopGid(ctx: Ctx, stored: string | null) {
  if (stored) return stored;
  const d = await adminGraphql<{ shop: { id: string } }>(ctx.shop, await ctx.accessToken(), `query ShopId { shop { id } }`);
  await ctx.admin.from("shopify_shops").update({ shop_gid: d.shop.id }).eq("shop_domain", ctx.shop);
  return d.shop.id;
}

/** Stores a store's plan and mirrors it into its workspace's billing row, which the SQL export rules read. */
export async function saveShopPlan(admin: Ctx["admin"], shop: string, ws: string, p: StoredPlan) {
  await admin.from("shopify_shops").update({
    plan_handle: p.handle, billing_period: p.period, last_checked_at: p.checkedAt,
    plan_cycle_start: p.cycleStart, plan_cycle_end: p.cycleEnd, plan_cancel_at_end: p.cancelAtEnd,
    plan_pending_handle: p.pendingHandle ?? null,
  }).eq("shop_domain", shop);
  const paid = p.handle !== "free";
  await admin.from("workspace_billing").upsert({
    workspace_id: ws,
    environment: "shopify",
    plan: appPlanFor(p.handle, p.period),
    status: paid ? "active" : "trialing",
    current_period_start: paid ? p.cycleStart : null,
    current_period_end: paid ? p.cycleEnd : null,
    cancel_at_period_end: p.cancelAtEnd,
  }, { onConflict: "workspace_id" });
}

/** Forgets a store's Shopify plan: the saved plan, its cache time and the allowance mirrored into its workspace.
 *  Used on uninstall and reinstall so the next lookup starts from nothing. Export usage already recorded is kept. */
export async function clearShopPlan(admin: Ctx["admin"], shop: string, ws: string | null) {
  const p = freePlan();
  const { error } = await admin.from("shopify_shops").update({
    plan_handle: p.handle, billing_period: null, last_checked_at: null, plan_cycle_start: null, plan_cycle_end: null,
    plan_cancel_at_end: false, plan_pending_handle: null,
  }).eq("shop_domain", shop);
  if (error) throw new Error(`Could not clear the store's plan: ${error.message}`);
  if (!ws) return;
  const { error: e } = await admin.from("workspace_billing").update({
    plan: appPlanFor("free"), status: "trialing", current_period_start: null, current_period_end: null, cancel_at_period_end: false,
  }).eq("workspace_id", ws).eq("environment", "shopify");
  if (e) throw new Error(`Could not clear the store's allowance: ${e.message}`);
}

/** Called only after webhook HMAC verification. Never derives a plan from the webhook body. */
export async function refreshShopSubscription(admin: Ctx["admin"], shop: string, app: ShopifyApp) {
  const { data: row, error } = await admin.from("shopify_shops")
    .select("shop_domain, app, workspace_id, uninstalled_at, access_token, refresh_token, token_expires_at, refresh_token_expires_at")
    .eq("shop_domain", shop).eq("app", app.id).maybeSingle();
  if (error) throw new Error(`Could not read the subscription's store: ${error.message}`);
  // Custom stores remain staff-managed; unknown, uninstalled and other-app stores stay untouched.
  if (!row || row.uninstalled_at || app.id === "custom") return;
  if (!row.workspace_id) throw new Error("The store has no workspace for its subscription.");
  const result = await checkShopPlan({
    shop, app: app.id, ws: row.workspace_id, admin,
    accessToken: async () => {
      const tokenKey = process.env["SHOPIFY_TOKEN_KEY"];
      if (!tokenKey) throw new Error("Shopify token encryption is not configured.");
      const { tokenGetter } = await import("./session.server");
      return tokenGetter(admin, row, { apiKey: app.apiKey, secret: app.secret, tokenKey })();
    },
  }, true);
  if (result.error) throw new Error(result.error);
}

/** Current plan for the shop. force=true bypasses the 5-minute cache (install, every app open, welcome page and webhook). */
export async function checkShopPlan(ctx: Ctx, force = false) {
  const cfg = partnerConfig(ctx.app);
  const { data: row } = await ctx.admin
    .from("shopify_shops")
    .select("billing_source, shop_gid, staff_plan, staff_plan_until, plan_handle, billing_period, last_checked_at, plan_cycle_start, plan_cycle_end, plan_cancel_at_end, plan_pending_handle, last_uninstalled_at")
    .eq("shop_domain", ctx.shop)
    .single();
  const stored: StoredPlan = {
    handle: isStoredHandle(row?.plan_handle) ? row.plan_handle : "free",
    period: row?.billing_period ?? null,
    checkedAt: row?.last_checked_at ?? null,
    cycleStart: row?.plan_cycle_start ?? null,
    cycleEnd: row?.plan_cycle_end ?? null,
    cancelAtEnd: Boolean(row?.plan_cancel_at_end),
    pendingHandle: isStoredHandle(row?.plan_pending_handle) ? row.plan_pending_handle : null,
  };
  const result = await resolveShopPlan({
    app: ctx.app,
    billingSource: row?.billing_source === "web" ? "web" : "shopify",
    stored,
    configured: cfg.configured,
    force,
    lastUninstalledAt: row?.last_uninstalled_at ?? null,
    // Shopify refuses subscription lookups for custom apps, so staff set those stores' plans.
    ...(ctx.app === "custom" ? { staff: { plan: row?.staff_plan ?? null, until: row?.staff_plan_until ?? null } } : {}),
    fetchSubscription: async () => partnerQuery(ctx.app, cfg.appId!, await shopGid(ctx, row?.shop_gid ?? null)),
    save: (p) => saveShopPlan(ctx.admin, ctx.shop, ctx.ws, p),
  });
  if (result.error) console.error("shopify plan check", ctx.shop, result.error);
  return { ...result, configured: cfg.configured, upgradeUrl: cfg.configured && result.source !== "staff" ? pricingPlansUrl(ctx.shop, cfg.appHandle!) : null };
}
