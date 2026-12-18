import { EXPORT_PACKS, PACK_TIERS, couponFor, type CouponKey } from "@/lib/stillframe/plans-config";
import { SALE_PRICE_KEYS } from "./plan-map";
import { planTier } from "./plan";
import { createServerFn } from "@tanstack/react-start";
import type Stripe from "stripe";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type StripeEnv, createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";
import { ensurePortalConfig } from "./portal.server";

const idRe = /^[a-zA-Z0-9_-]+$/;
const RETURN_HOSTS = ["gravitypants.com", "aimante.co", "lovable.app", "lovableproject.com"];
/** Only send people back to this app's own sites after Stripe. */
function safeReturnUrl(u: unknown): string {
  let url: URL;
  try { url = new URL(String(u)); } catch { throw new Error("Invalid return address"); }
  const host = url.hostname.toLowerCase();
  const ok = (url.protocol === "https:" && RETURN_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)))
    || (url.protocol === "http:" && host === "localhost");
  if (!ok) throw new Error("Invalid return address");
  return url.toString();
}
type Env = { environment: StripeEnv };

function checkEnv(e: unknown): StripeEnv {
  if (e !== "sandbox" && e !== "live") throw new Error("Invalid environment");
  return e;
}

export const createCheckoutSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { priceId: string; workspaceId: string; returnUrl: string; offer?: "founding" } & Env) => {
    if (!idRe.test(d.priceId) || !idRe.test(d.workspaceId)) throw new Error("Invalid input");
    if (d.offer !== undefined && d.offer !== "founding") throw new Error("Invalid offer");
    return { ...d, returnUrl: safeReturnUrl(d.returnUrl), environment: checkEnv(d.environment) };
  })
  .handler(async ({ data, context }): Promise<{ clientSecret: string } | { error: string }> => {
    const { supabase, userId } = context;
    const { data: member } = await supabase.rpc("is_workspace_admin", { _ws: data.workspaceId });
    if (!member) return { error: "Only the workspace owner or an admin can change billing." };
    const { data: plan } = await supabase.from("plans").select("price_id").eq("price_id", data.priceId).maybeSingle();
    // Retired plans (Business, Simple) are never sold again; existing subscribers keep theirs.
    if (!plan || !SALE_PRICE_KEYS.includes(data.priceId)) return { error: "That plan isn't available." };
    const offerKey: CouponKey | null = data.offer === "founding" ? "founding" : null;
    if (offerKey && !couponFor(offerKey, data.priceId)) return { error: "That offer is only for Starter billed yearly." };
    // Teammates are covered by the team they joined: never let them buy a second plan.
    const { data: joined } = await supabase
      .from("workspace_members")
      .select("workspace_id, role")
      .eq("user_id", userId)
      .neq("role", "owner");
    const joinedIds = (joined ?? []).map((m) => m.workspace_id);
    if (joinedIds.length) {
      const { data: paid } = await supabase
        .from("workspace_billing")
        .select("workspace_id, plan, status, current_period_end")
        .in("workspace_id", joinedIds)
        .not("plan", "in", "(trial,none)");
      const covered = (paid ?? []).some(
        (b) => b.status !== "canceled" || (b.current_period_end && new Date(b.current_period_end) > new Date()),
      );
      if (covered) return { error: "You're already on a team's paid plan, so you don't need to buy one. Switch to your team's workspace next to the logo." };
    }
    // A plan the person already pays for covers every workspace they own: never sell a second one.
    const { data: source } = await supabase.rpc("billing_source" as never, { _ws: data.workspaceId } as never);
    if (source && source !== data.workspaceId) {
      return { error: "Your plan already covers this workspace, so there's nothing to buy. Open Manage Billing to change it." };
    }
    const { data: billing } = await supabase
      .from("workspace_billing")
      .select("stripe_customer_id")
      .eq("workspace_id", data.workspaceId)
      .maybeSingle();

    const { data: u } = await supabase.auth.getUser();
    try {
      const stripe = createStripeClient(data.environment);
      const prices = await stripe.prices.list({ lookup_keys: [data.priceId] });
      const price = prices.data[0];
      if (!price) return { error: "That plan isn't available." };

      let customerId = await resolveCustomer(stripe, billing?.stripe_customer_id ?? null, data.workspaceId);
      // Never start a second subscription: plan changes go through Manage Billing.
      if (customerId) {
        const live = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 });
        if (live.data.some((s) => ["active", "trialing", "past_due", "unpaid"].includes(s.status))) {
          return { error: "This workspace already has a plan. Use Manage Billing to switch plans." };
        }
      }
      if (!customerId) {
        const c = await stripe.customers.create({
          ...(u.user?.email ? { email: u.user.email } : {}),
          metadata: { userId, workspaceId: data.workspaceId },
        });
        customerId = c.id;
      }
      const meta = { userId, workspaceId: data.workspaceId };
      let discounts: { coupon: string }[] | undefined;
      if (offerKey) {
        const { ensureCoupon } = await import("./coupons.server");
        const coupon = await ensureCoupon(stripe, offerKey);
        if (!coupon.available) return { error: "The founding member offer is no longer available. You can still choose Starter at the regular price." };
        discounts = [{ coupon: coupon.id }];
      }
      const session = await stripe.checkout.sessions.create({
        line_items: [{ price: price.id, quantity: 1 }],
        mode: "subscription",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        ...(discounts ? { discounts } : {}),
        metadata: { ...meta, managed_payments: "true" },
        subscription_data: { metadata: meta },
        managed_payments: { enabled: true },
      } as Stripe.Checkout.SessionCreateParams);
      return { clientSecret: session.client_secret ?? "" };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });

/** One-time purchase: a pack of extra exports that never expire. */
export const createTopUpSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { workspaceId: string; returnUrl: string; packId?: string } & Env) => {
    if (!idRe.test(d.workspaceId)) throw new Error("Invalid input");
    const pack = EXPORT_PACKS.find((p) => p.id === (d.packId ?? "extra_exports_5"));
    if (!pack) throw new Error("Invalid pack");
    return { ...d, returnUrl: safeReturnUrl(d.returnUrl), packId: pack.id, environment: checkEnv(d.environment) };
  })
  .handler(async ({ data, context }): Promise<{ clientSecret: string } | { error: string }> => {
    const { supabase, userId } = context;
    const { data: member } = await supabase.rpc("is_workspace_admin", { _ws: data.workspaceId });
    if (!member) return { error: "Only the workspace owner or an admin can change billing." };
    // Packs are for paid plans only; the Free plan upgrades instead.
    const [{ data: eff }, { data: staff }] = await Promise.all([
      supabase.rpc("effective_billing", { _ws: data.workspaceId }),
      supabase.rpc("is_platform_admin"),
    ]);
    if (!canBuyPacks(eff as never, staff === true)) return { error: "Export packs are available on paid plans. Choose a plan first." };
    // Extra exports belong to the plan that covers this workspace, so the pack is shared.
    const { data: source } = await supabase.rpc("billing_source" as never, { _ws: data.workspaceId } as never);
    const payer = (source as string | null) ?? data.workspaceId;
    const { data: billing } = await supabase
      .from("workspace_billing")
      .select("stripe_customer_id")
      .eq("workspace_id", payer)
      .maybeSingle();

    const { data: u } = await supabase.auth.getUser();
    try {
      const stripe = createStripeClient(data.environment);
      const prices = await stripe.prices.list({ lookup_keys: [data.packId] });
      const price = prices.data[0];
      if (!price) return { error: "That pack isn't available." };
      let customerId = await resolveCustomer(stripe, billing?.stripe_customer_id ?? null, payer);
      if (!customerId) {
        const c = await stripe.customers.create({
          ...(u.user?.email ? { email: u.user.email } : {}),
          metadata: { userId, workspaceId: payer },
        });
        customerId = c.id;
      }
      const session = await stripe.checkout.sessions.create({
        line_items: [{ price: price.id, quantity: 1 }],
        mode: "payment",
        ui_mode: "embedded_page",
        return_url: data.returnUrl,
        customer: customerId,
        metadata: { userId, workspaceId: payer, topup: data.packId, managed_payments: "true" },
        managed_payments: { enabled: true },
      } as Stripe.Checkout.SessionCreateParams);
      return { clientSecret: session.client_secret ?? "" };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });

export const createPortalSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { workspaceId: string; returnUrl: string } & Env) => {
    if (!idRe.test(d.workspaceId)) throw new Error("Invalid input");
    return { ...d, returnUrl: safeReturnUrl(d.returnUrl), environment: checkEnv(d.environment) };
  })
  .handler(async ({ data, context }): Promise<{ url: string } | { error: string }> => {
    const { data: isAdmin } = await context.supabase.rpc("is_workspace_admin", { _ws: data.workspaceId });
    if (!isAdmin) return { error: "Only the workspace owner or an admin can change billing." };
    const { data: source } = await context.supabase.rpc("billing_source" as never, { _ws: data.workspaceId } as never);
    // Manage the subscription that actually covers this workspace, even when another one pays for it.
    const payer = (source as string | null) ?? data.workspaceId;
    const { data: billing } = await context.supabase
      .from("workspace_billing")
      .select("stripe_customer_id")
      .eq("workspace_id", payer)
      .maybeSingle();

    try {
      const stripe = createStripeClient(data.environment);
      const customer = await resolveCustomer(stripe, billing?.stripe_customer_id ?? null, payer);
      if (!customer) return { error: "There's no billing to manage yet. Pick a plan first." };
      const configuration = await ensurePortalConfig(stripe);
      const portal = await stripe.billingPortal.sessions.create({ customer, return_url: data.returnUrl, configuration });
      return { url: portal.url };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });

/** Saved customer ids may come from the other (test/live) environment; only reuse one that exists here. */
async function resolveCustomer(stripe: Stripe, saved: string | null, workspaceId: string): Promise<string | null> {
  if (saved) {
    try {
      const c = await stripe.customers.retrieve(saved);
      if (!("deleted" in c && c.deleted)) return c.id;
    } catch {
      // Not in this environment; fall back to a metadata lookup.
    }
  }
  const found = await stripe.customers.search({ query: `metadata['workspaceId']:'${workspaceId}'`, limit: 1 });
  return found.data[0]?.id ?? null;
}

/** Export packs: only workspaces covered by a live paid plan (or staff) may buy them. */
export function canBuyPacks(b: Parameters<typeof planTier>[0], staff = false): boolean {
  if (staff) return true;
  const tier = planTier(b);
  return tier != null && PACK_TIERS.includes(tier);
}
