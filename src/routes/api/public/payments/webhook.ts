import { EXPORT_PACKS } from "@/lib/stillframe/plans-config";
import { createFileRoute } from "@tanstack/react-router";
import { type StripeEnv, verifyWebhook } from "@/lib/stripe.server";
import { PLAN_NAMES, mapStatus, readSubscriptionItems } from "@/lib/stillframe/plan-map";

const iso = (sec?: number | null) => (sec ? new Date(sec * 1000).toISOString() : null);

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Workspace owner's email + display name, for lifecycle emails. */
async function ownerContact(db: any, ws: string) {
  const { data: m } = await db
    .from("workspace_members")
    .select("user_id")
    .eq("workspace_id", ws)
    .eq("role", "owner")
    .maybeSingle();
  if (!m) return null;
  const { data: u } = await db.auth.admin.getUserById(m.user_id);
  const email = u?.user?.email as string | undefined;
  if (!email) return null;
  const { data: p } = await db.from("profiles").select("display_name").eq("user_id", m.user_id).maybeSingle();
  return { email, name: (p?.display_name as string | null) ?? undefined };
}

/** Sends a lifecycle email; failures are logged, never thrown (billing sync must not fail). */
async function sendLifecycle(template: string, ws: string, data: Record<string, unknown>, key: string) {
  try {
    const db = await admin();
    const contact = await ownerContact(db, ws);
    if (!contact) return;
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    await sendTemplateEmail(template, contact.email, {
      templateData: { name: contact.name, ...data },
      idempotencyKey: key,
    });
  } catch (e) {
    console.error("Lifecycle email failed:", template, e);
  }
}

async function syncSubscription(sub: any, env: StripeEnv, deleted = false) {
  const db = await admin();
  let ws: string | undefined = sub.metadata?.workspaceId;
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (!ws && customer) {
    const { data } = await db.from("workspace_billing").select("workspace_id").eq("stripe_customer_id", customer).maybeSingle();
    ws = data?.workspace_id;
  }
  if (!ws && customer) {
    // Portal changes or events racing checkout.session.completed: the Stripe
    // customer was created with metadata.workspaceId, so read it from there.
    try {
      const { createStripeClient } = await import("@/lib/stripe.server");
      const c: any = await createStripeClient(env).customers.retrieve(customer);
      const candidate = !c?.deleted ? (c?.metadata?.workspaceId as string | undefined) : undefined;
      if (candidate) {
        const { data } = await db.from("workspace_billing").select("workspace_id").eq("workspace_id", candidate).maybeSingle();
        ws = data?.workspace_id;
      }
    } catch (e) {
      console.error("Customer lookup failed", customer, e);
    }
  }
  if (!ws) {
    // Throw so the webhook answers 400 and Stripe retries instead of dropping the sync.
    throw new Error(`Subscription without workspace ${sub.id}`);
  }
  const read = readSubscriptionItems((sub.items?.data ?? []) as any[]);
  const item: any = read.planItem;
  const plan = read.plan;
  if (deleted) {
    // An old subscription ending must not cancel the plan a newer subscription is paying for.
    const { data: row } = await db.from("workspace_billing").select("stripe_subscription_id").eq("workspace_id", ws).maybeSingle();
    if (row?.stripe_subscription_id && row.stripe_subscription_id !== sub.id) {
      console.error("Webhook: ignored the end of a subscription this workspace no longer uses", sub.id);
      return { ws, plan: undefined };
    }
  } else if (!plan) {
    // A price this app does not know: keep the customer's current plan and access, never remove it.
    console.error("Webhook: subscription has no known plan price; current access kept", sub.id, read.unknown);
    return { ws, plan: undefined };
  }
  if (!deleted && plan) {
    // Read before the plan is overwritten: a move away from Business records which option was taken.
    const { recordBusinessChoice } = await import("@/lib/stillframe/growth.server");
    await recordBusinessChoice(db, ws, plan).catch((e) => console.error("Business choice not recorded", e));
  }
  await db
    .from("workspace_billing")
    .update({
      stripe_customer_id: customer ?? null,
      stripe_subscription_id: sub.id,
      environment: env,
      plan: deleted ? "none" : plan,
      status: deleted ? "canceled" : mapStatus(sub.status),
      current_period_start: iso(item?.current_period_start ?? sub.current_period_start),
      current_period_end: iso(item?.current_period_end ?? sub.current_period_end),
      cancel_at_period_end: Boolean(sub.cancel_at_period_end || sub.cancel_at),
      storage_addon_units: deleted ? 0 : read.storageUnits,
      extra_seats: deleted || read.tier !== "team" ? 0 : read.extraSeats,
    } as never)
    .eq("workspace_id", ws);
  if (!deleted && read.tier === "team") {
    const { markTrialConverted } = await import("@/lib/stillframe/growth.server");
    await markTrialConverted(db, ws);
  }
  return { ws, plan };
}

async function handle(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);
  const obj = event.data.object;
  switch (event.type) {
    case "checkout.session.completed": {
      const ws = obj.metadata?.workspaceId;
      if (ws && obj.customer) {
        const db = await admin();
        await db.from("workspace_billing").update({ stripe_customer_id: obj.customer, environment: env }).eq("workspace_id", ws);
      }
      // One-time top-up pack: credit the pack's exports once payment is final.
      const pack = EXPORT_PACKS.find((p) => p.id === obj.metadata?.topup);
      if (ws && pack && obj.mode === "payment" && obj.payment_status !== "unpaid") {
        const db = await admin();
        // Kept as a history so the app can tell when packs are bought often (one row per payment).
        await db.from("export_pack_purchases" as never).upsert(
          { workspace_id: ws, pack_id: pack.id, exports: pack.exports, amount_cents: obj.amount_subtotal ?? pack.price * 100, checkout_session: obj.id } as never,
          { onConflict: "checkout_session", ignoreDuplicates: true },
        );
        const { data: b } = await db.from("workspace_billing").select("extra_exports, last_topup_session").eq("workspace_id", ws).maybeSingle();
        if (b && b.last_topup_session !== obj.id) {
          await db
            .from("workspace_billing")
            .update({ extra_exports: (b.extra_exports ?? 0) + pack.exports, last_topup_session: obj.id })
            .eq("workspace_id", ws);
        }
      }
      break;
    }
    case "customer.subscription.created": {
      const r = await syncSubscription(obj, env);
      if (r?.ws && r.plan) {
        await sendLifecycle("plan-started", r.ws, { planName: PLAN_NAMES[r.plan] ?? "Your plan" }, `plan-started-${obj.id}`);
      }
      break;
    }
    case "customer.subscription.updated":
      await syncSubscription(obj, env);
      break;
    case "customer.subscription.deleted": {
      const r = await syncSubscription(obj, env, true);
      if (r?.ws) {
        const end = obj.current_period_end
          ? new Date(obj.current_period_end * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
          : undefined;
        await sendLifecycle("plan-cancelled", r.ws, { endDate: end }, `plan-cancelled-${obj.id}`);
      }
      break;
    }
    case "invoice.payment_failed": {
      const db = await admin();
      if (obj.customer) {
        await db.from("workspace_billing").update({ status: "past_due" }).eq("stripe_customer_id", obj.customer);
        const { data } = await db.from("workspace_billing").select("workspace_id").eq("stripe_customer_id", obj.customer).maybeSingle();
        if (data?.workspace_id) {
          await sendLifecycle("payment-failed", data.workspace_id, {}, `payment-failed-${obj.id}`);
        }
      }
      break;
    }
    default:
      break;
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") return Response.json({ received: true, ignored: "invalid env" });
        try {
          await handle(request, rawEnv);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
