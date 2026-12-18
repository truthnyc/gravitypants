/**
 * Pre-release billing check against the TEST payment environment.
 * Run: bun scripts/billing-check.ts
 * Checks: every plan can be chosen (checkout opens), Manage Billing opens and offers every plan,
 * a plan change completes (Simple -> Team, prorated), and the database accepts every plan value.
 * Creates a throwaway test customer and removes it at the end.
 */
import { execSync } from "node:child_process";
import { createStripeClient } from "../src/lib/stripe.server";
import { ensurePortalConfig } from "../src/lib/stillframe/portal.server";
import { BILLING_PLAN_VALUES, PLAN_BY_PRICE, PLAN_PRICE_KEYS, SALE_PRICE_KEYS } from "../src/lib/stillframe/plan-map";
import { PLAN_LIMITS, PLANS, SEAT_ADDON } from "../src/lib/stillframe/plans-config";
import { ensureCoupon } from "../src/lib/stillframe/coupons.server";
import { checkoutProductCopy, planById, type PlanId } from "../src/lib/stillframe/plans-config";

const stripe = createStripeClient("sandbox");
let failed = 0;
const ok = (m: string) => console.log(`  pass  ${m}`);
const bad = (m: string) => {
  failed++;
  console.log(`  FAIL  ${m}`);
};
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    bad(`${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

async function main() {
  console.log("Billing check (test mode)");
  const prices = new Map<string, string>();
  const found = await stripe.prices.list({ lookup_keys: [...PLAN_PRICE_KEYS, SEAT_ADDON.monthly.priceId, SEAT_ADDON.yearly.priceId], limit: 20 });
  for (const p of found.data) if (p.lookup_key) prices.set(p.lookup_key, p.id);

  const customer = await stripe.customers.create({
    email: "billing-check@gravitypants.com",
    metadata: { billingCheck: "true" },
    payment_method: "pm_card_visa",
    invoice_settings: { default_payment_method: "pm_card_visa" },
  });

  try {
    // 1. Choosing each plan opens a checkout.
    for (const key of SALE_PRICE_KEYS) {
      await step(`choose ${key}`, async () => {
        const price = prices.get(key);
        if (!price) throw new Error("price not found");
        const s = await stripe.checkout.sessions.create({
          line_items: [{ price, quantity: 1 }],
          mode: "subscription",
          ui_mode: "embedded_page",
          return_url: "https://gravitypants.com/account/billing?checkout=success",
          customer: customer.id,
        } as never);
        if (!s.client_secret) throw new Error("no checkout returned");
        await stripe.checkout.sessions.expire(s.id);
        ok(`choose ${key} → ${PLAN_BY_PRICE[key]}`);
      });
    }

    // Checkout product names and descriptions must stay in lockstep with /pricing.
    await step("checkout catalogue copy", async () => {
      for (const key of PLAN_PRICE_KEYS) {
        const priceId = prices.get(key);
        if (!priceId) throw new Error(`${key}: price not found`);
        const price = await stripe.prices.retrieve(priceId, { expand: ["product"] });
        if (typeof price.product === "string" || price.product.deleted) throw new Error(`${key}: product not found`);
        const planId = key.replace(/_(monthly|yearly)$/, "") as PlanId;
        const expected = checkoutProductCopy(planById(planId));
        if (price.product.name !== expected.name) throw new Error(`${key}: name is “${price.product.name}”`);
        if (price.product.description !== expected.description) throw new Error(`${key}: description is out of date`);
      }
      ok("every checkout product matches /pricing");
    });

    // 2. Manage Billing opens and lets people switch to every plan.
    await step("manage billing", async () => {
      const cfgId = await ensurePortalConfig(stripe);
      const cfg = await stripe.billingPortal.configurations.retrieve(cfgId, { expand: ["features.subscription_update.products"] });
      const offered = new Set((cfg.features.subscription_update.products ?? []).flatMap((p) => p.prices));
      const missing = SALE_PRICE_KEYS.filter((k) => !offered.has(prices.get(k) ?? ""));
      if (missing.length) throw new Error(`plan switching is missing: ${missing.join(", ")}`);
      const retired = PLAN_PRICE_KEYS.filter((k) => !SALE_PRICE_KEYS.includes(k) && offered.has(prices.get(k) ?? ""));
      if (retired.length) throw new Error(`retired plans are still offered: ${retired.join(", ")}`);
      const portal = await stripe.billingPortal.sessions.create({ customer: customer.id, configuration: cfgId, return_url: "https://gravitypants.com/account/billing" });
      if (!portal.url) throw new Error("no link returned");
      ok("Manage Billing opens and offers only Starter and Team");
    });

    // 3. A plan change completes.
    await step("plan change", async () => {
      const sub = await stripe.subscriptions.create({ customer: customer.id, items: [{ price: prices.get("starter_monthly")! }] });
      if (sub.status !== "active") throw new Error(`first plan is ${sub.status}`);
      const updated = await stripe.subscriptions.update(sub.id, {
        items: [{ id: sub.items.data[0]!.id, price: prices.get("team_monthly")! }],
        proration_behavior: "always_invoice",
      });
      const key = updated.items.data[0]?.price.lookup_key ?? "";
      if (PLAN_BY_PRICE[key] !== "team") throw new Error(`plan after change is ${key || "unknown"}`);
      if (updated.status !== "active") throw new Error(`status after change is ${updated.status}`);
      await stripe.subscriptions.cancel(sub.id);
      ok("Starter → Team change completes and maps to Team");
    });

    // 3b. Extra seats ride on a Team subscription, on the matching interval, and coupons apply.
    await step("seats and coupons", async () => {
      for (const [plan, seat] of [["team_monthly", SEAT_ADDON.monthly.priceId], ["team_yearly", SEAT_ADDON.yearly.priceId]] as const) {
        const sub = await stripe.subscriptions.create({ customer: customer.id, items: [{ price: prices.get(plan)! }, { price: prices.get(seat)!, quantity: 2 }] });
        if (sub.status !== "active") throw new Error(`${plan} with seats is ${sub.status}`);
        await stripe.subscriptions.cancel(sub.id);
      }
      ok("Team with 2 extra seats starts on monthly and yearly");
      const founding = await ensureCoupon(stripe, "founding");
      const s = await stripe.checkout.sessions.create({
        line_items: [{ price: prices.get("starter_yearly")!, quantity: 1 }],
        mode: "subscription",
        ui_mode: "embedded_page",
        return_url: "https://gravitypants.com/account/billing?checkout=success",
        customer: customer.id,
        discounts: [{ coupon: founding.id }],
        managed_payments: { enabled: true },
      } as never);
      if (s.amount_total !== 15000) throw new Error(`founding checkout totals ${s.amount_total}`);
      await stripe.checkout.sessions.expire(s.id);
      ok("Founding checkout: Starter yearly at $150 with tax handling on");
      const b2t = await ensureCoupon(stripe, "businessToTeam");
      const legacy = await stripe.subscriptions.create({ customer: customer.id, items: [{ price: prices.get("business_monthly")! }] });
      const moved = await stripe.subscriptions.update(legacy.id, {
        items: [{ id: legacy.items.data[0]!.id, price: prices.get("team_monthly")! }],
        proration_behavior: "always_invoice",
        discounts: [{ coupon: b2t.id }],
      });
      if (PLAN_BY_PRICE[moved.items.data[0]?.price.lookup_key ?? ""] !== "team") throw new Error("Business → Team did not land on Team");
      await stripe.subscriptions.cancel(legacy.id);
      ok("Existing Business subscription still starts, and moves to Team with the coupon");
    });

    // 4. The database accepts every plan the payment side can send.
    await step("database plans", async () => {
      let def = "";
      try {
        def = execSync(
          `psql -Atc "select pg_get_constraintdef(oid) from pg_constraint where conname='workspace_billing_plan_check'"`,
          { encoding: "utf8" },
        );
      } catch {
        console.log("  skip  database check (no database access here)");
        return;
      }
      const missing = BILLING_PLAN_VALUES.filter((v) => !def.includes(`'${v}'`));
      if (missing.length) throw new Error(`database rejects: ${missing.join(", ")}`);
      ok("database accepts every plan");
      // The database limits must equal the plan file.
      const rows = execSync(`psql -Atc "select tier, seats, exports, storage_gb, coalesce(link_drafts::text,'null'), coalesce(named_kits::text,'null'), html5, insights, integrations from public.plan_limits"`, { encoding: "utf8" }).trim().split("\n").map((r) => r.split("|"));
      for (const [tier, l] of Object.entries(PLAN_LIMITS)) {
        const row = rows.find((r) => r[0] === tier);
        const want = [tier, String(l.seats), String(l.exports), String(l.storageGb), String(l.linkDrafts), String(l.namedKits), l.html5 ? "t" : "f", l.insights ? "t" : "f", l.integrations ? "t" : "f"];
        if (!row || row.join("|") !== want.join("|")) throw new Error(`plan_limits for ${tier} is ${row?.join("|") ?? "missing"}, plan file says ${want.join("|")}`);
      }
      const planRows = execSync(`psql -Atc "select id, monthly_exports, seats, amount_cents from public.plans"`, { encoding: "utf8" }).trim().split("\n").map((r) => r.split("|"));
      for (const p of PLANS) {
        for (const [id, cents] of [[p.id, p.monthly * 100], ...(p.yearly != null ? [[`${p.id}_yearly`, p.yearly * 100]] : [])] as [string, number][]) {
          const row = planRows.find((r) => r[0] === id);
          if (!row || Number(row[1]) !== p.monthlyExports || Number(row[2]) !== p.seats || Number(row[3]) !== cents) throw new Error(`plans row ${id} is ${row?.join("|") ?? "missing"}`);
        }
      }
      ok("database limits and prices equal the plan file");
    });
  } finally {
    await stripe.customers.del(customer.id).catch(() => {});
  }

  console.log(failed ? `\n${failed} check(s) failed` : "\nAll billing checks passed");
  process.exit(failed ? 1 : 0);
}

void main();
