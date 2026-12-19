import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { type StripeEnv, createStripeClient, getStripeErrorMessage } from "@/lib/stripe.server";
import { priceKeyOf, readSubscriptionItems } from "./plan-map";
import { planSwitch, seatChange } from "./plan-change";
import { PRICE_PLANS } from "./plans-config";

const uuid = /^[0-9a-f-]{36}$/i;
const idRe = /^[a-zA-Z0-9_-]+$/;
/* eslint-disable @typescript-eslint/no-explicit-any */

type Ctx = { supabase: any };
type Loaded =
  | { error: string }
  | { stripe: ReturnType<typeof createStripeClient>; sub: any; read: ReturnType<typeof readSubscriptionItems<any>>; planKey: string; people: number };

/** Admin check, then the subscription that pays for this workspace and how many people are on its team. */
async function load(context: Ctx, workspaceId: string, environment: StripeEnv): Promise<Loaded> {
  const sb = context.supabase;
  const { data: isAdmin } = await sb.rpc("is_workspace_admin", { _ws: workspaceId });
  if (!isAdmin) return { error: "Only the workspace owner or an admin can change billing." };
  const { data: source } = await sb.rpc("billing_source", { _ws: workspaceId });
  const payer = (source as string | null) ?? workspaceId;
  if (payer !== workspaceId) return { error: "This workspace is covered by a plan on another workspace. Change the plan there." };
  const { data: wb } = await sb.from("workspace_billing").select("stripe_subscription_id, comp_plan, comp_until, team_trial_ends_at").eq("workspace_id", payer).maybeSingle();
  // A Team trial rides on the same columns as a staff-given plan, but the customer still pays for Starter and may switch.
  const onTrial = !!wb?.team_trial_ends_at && wb.comp_plan === "team" && Date.parse(wb.comp_until ?? "") === Date.parse(wb.team_trial_ends_at);
  if (!onTrial && wb?.comp_plan && wb.comp_until && new Date(wb.comp_until) > new Date()) return { error: "This plan was set up by Gravity Pants, so it can't be changed here. Contact support." };
  if (!wb?.stripe_subscription_id) return { error: "This plan isn't billed here, so it can't be changed. Contact support." };
  const [{ count: members }, { count: invites }] = await Promise.all([
    sb.from("workspace_members").select("user_id", { count: "exact", head: true }).eq("workspace_id", payer),
    sb.from("workspace_invites").select("id", { count: "exact", head: true }).eq("workspace_id", payer).is("accepted_at", null).gt("expires_at", new Date().toISOString()),
  ]);
  const stripe = createStripeClient(environment);
  const sub = await stripe.subscriptions.retrieve(wb.stripe_subscription_id);
  if (!["active", "trialing", "past_due"].includes(sub.status)) return { error: "This plan has ended. Pick a plan to start again." };
  const read = readSubscriptionItems(sub.items.data as any[]);
  if (!read.planItem) return { error: "We couldn't read your current plan. Contact support and we'll change it for you." };
  return { stripe, sub, read, planKey: priceKeyOf(read.planItem), people: (members ?? 0) + (invites ?? 0) };
}

const checkEnv = (e: unknown): StripeEnv => {
  if (e !== "sandbox" && e !== "live") throw new Error("Invalid environment");
  return e;
};

export type PlanChangeResult = { ok: true; amountDue: number; credit: number; currency: string; discount: string | null } | { error: string };

/** Starter ⇄ Team (and legacy → Starter/Team) on the existing subscription, with a prorated charge or credit. `preview` only prices it. */
export const changePlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { workspaceId: string; priceId: string; preview: boolean; environment: StripeEnv }) => {
    if (!uuid.test(d.workspaceId) || !idRe.test(d.priceId)) throw new Error("Invalid input");
    return { ...d, preview: d.preview === true, environment: checkEnv(d.environment) };
  })
  .handler(async ({ data, context }): Promise<PlanChangeResult> => {
    try {
      const l = await load(context as Ctx, data.workspaceId, data.environment);
      if ("error" in l) return l;
      const decision = planSwitch({ currentKey: l.planKey, targetKey: data.priceId, people: l.people, extraSeats: l.read.extraSeats });
      if (!decision.ok) return { error: decision.error };
      const wanted = [data.priceId, ...(decision.seatPriceId ? [decision.seatPriceId] : [])];
      const prices = await l.stripe.prices.list({ lookup_keys: wanted, limit: 10 });
      const byKey = new Map(prices.data.map((p) => [p.lookup_key ?? "", p.id]));
      const target = byKey.get(data.priceId);
      if (!target) return { error: "That plan isn't available." };
      const items: any[] = [{ id: l.read.planItem.id, price: target }];
      if (decision.seats === "swap" && l.read.seatItem && decision.seatPriceId) {
        const seatPrice = byKey.get(decision.seatPriceId);
        if (!seatPrice) return { error: "Extra seats aren't available on that billing period yet." };
        items.push({ id: l.read.seatItem.id, price: seatPrice, quantity: l.read.extraSeats });
      } else if (l.read.seatItem && l.read.extraSeats === 0) {
        items.push({ id: l.read.seatItem.id, deleted: true });
      }
      let discounts: { coupon: string }[] | undefined;
      if (decision.coupon) {
        const { ensureCoupon } = await import("./coupons.server");
        const c = await ensureCoupon(l.stripe, decision.coupon);
        if (c.available) discounts = [{ coupon: c.id }];
      }
      const customer = typeof l.sub.customer === "string" ? l.sub.customer : l.sub.customer.id;
      const preview = await l.stripe.invoices.createPreview({
        customer,
        subscription: l.sub.id,
        subscription_details: { items, proration_behavior: "always_invoice" },
        ...(discounts ? { discounts } : {}),
      } as never);
      const summary = {
        ok: true as const,
        amountDue: Math.max(0, preview.amount_due),
        credit: preview.total < 0 ? -preview.total : 0,
        currency: preview.currency,
        discount: discounts ? decision.coupon : null,
      };
      if (data.preview) return summary;
      await l.stripe.subscriptions.update(l.sub.id, {
        items,
        proration_behavior: "always_invoice",
        payment_behavior: "error_if_incomplete",
        ...(discounts ? { discounts } : {}),
      } as never);
      if (PRICE_PLANS[l.planKey]?.tier === "business") {
        const [{ supabaseAdmin }, { recordBusinessChoice }] = await Promise.all([import("@/integrations/supabase/client.server"), import("./growth.server")]);
        await recordBusinessChoice(supabaseAdmin, data.workspaceId, PRICE_PLANS[data.priceId]?.tier ?? "", true).catch((e) => console.error("Business choice not recorded", e));
      }
      if (data.priceId.startsWith("team")) {
        const [{ supabaseAdmin }, { markTrialConverted }] = await Promise.all([import("@/integrations/supabase/client.server"), import("./growth.server")]);
        await markTrialConverted(supabaseAdmin, data.workspaceId).catch((e) => console.error("Team trial conversion not recorded", e));
      }
      return summary;
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });

/** Sets how many extra seats a Team subscription carries (0 removes them). The seat price follows the Team interval. */
export const setExtraSeats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { workspaceId: string; units: number; environment: StripeEnv }) => {
    if (!uuid.test(d.workspaceId)) throw new Error("Invalid input");
    return { ...d, units: Math.floor(Number(d.units)), environment: checkEnv(d.environment) };
  })
  .handler(async ({ data, context }): Promise<{ units: number } | { error: string }> => {
    try {
      const l = await load(context as Ctx, data.workspaceId, data.environment);
      if ("error" in l) return l;
      const decision = seatChange({ planKey: l.planKey, units: data.units, people: l.people });
      if (!decision.ok) return { error: decision.error };
      const existing = l.read.seatItem;
      if (data.units === l.read.extraSeats) return { units: data.units };
      // More seats are charged now; fewer seats leave a credit for the next invoice.
      const proration_behavior = data.units > l.read.extraSeats ? "always_invoice" : "create_prorations";
      if (data.units === 0) {
        if (existing) await l.stripe.subscriptionItems.del(existing.id, { proration_behavior: "create_prorations" });
      } else if (existing && priceKeyOf(existing) === decision.priceId) {
        await l.stripe.subscriptionItems.update(existing.id, { quantity: data.units, proration_behavior });
      } else {
        const prices = await l.stripe.prices.list({ lookup_keys: [decision.priceId], limit: 1 });
        const price = prices.data[0];
        if (!price) return { error: "Extra seats aren't available right now." };
        if (existing) await l.stripe.subscriptionItems.update(existing.id, { price: price.id, quantity: data.units, proration_behavior });
        else await l.stripe.subscriptionItems.create({ subscription: l.sub.id, price: price.id, quantity: data.units, proration_behavior });
      }
      return { units: data.units };
    } catch (e) {
      return { error: getStripeErrorMessage(e) };
    }
  });
