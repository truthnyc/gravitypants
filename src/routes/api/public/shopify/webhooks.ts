import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { shopifyApps } from "@/lib/shopify/apps.server";
import { isShopDomain, verifyWebhookHmac } from "@/lib/shopify/shopify.server";
import { isWebhookTopic } from "@/lib/shopify/compliance";

const id = z.union([z.string(), z.number()]).transform(String);
// Only the fields we act on or log; shopper emails and phone numbers in the payload are never read or kept.
const Body = z.object({
  shop_domain: z.string().optional(),
  myshopify_domain: z.string().optional(),
  shop_id: id.optional(),
  id: id.optional(),
  customer: z.object({ id: id.optional() }).partial().optional(),
  data_request: z.object({ id: id.optional() }).partial().optional(),
});

const reply = (status: number, text = "") => new Response(text, { status, headers: { "cache-control": "no-store" } });

// Shopify's mandatory compliance webhooks (customers/data_request, customers/redact, shop/redact) plus app/uninstalled,
// for both apps. Public route: nothing is read or done until the HMAC matches one configured app's secret.
export const Route = createFileRoute("/api/public/shopify/webhooks")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apps = shopifyApps();
        if (!apps.length) return reply(503, "Shopify app is not configured yet.");
        const raw = await request.arrayBuffer();
        const app = await verifyWebhookHmac(raw, request.headers.get("x-shopify-hmac-sha256"), apps);
        if (!app) return reply(401, "Invalid webhook signature");

        const topic = request.headers.get("x-shopify-topic");
        if (topic === "app_subscriptions/update") {
          // The body was used only to verify HMAC. Identity comes from Shopify's shop header;
          // plan details always come from a fresh Partner API activeSubscription lookup.
          const shop = (request.headers.get("x-shopify-shop-domain") ?? "").toLowerCase();
          if (!isShopDomain(shop)) return reply(400, "Invalid shop");
          try {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { refreshShopSubscription } = await import("@/lib/shopify/app-pricing.server");
            await refreshShopSubscription(supabaseAdmin, shop, app);
          } catch (e) {
            // Acknowledge the notification even if Shopify's lookup fails; keep the last confirmed plan.
            console.error("shopify subscription refresh", shop, e);
          }
          return reply(200);
        }
        if (!isWebhookTopic(topic)) return reply(200);

        let json: unknown;
        try {
          json = JSON.parse(new TextDecoder().decode(raw));
        } catch {
          return reply(400, "Invalid body");
        }
        const parsed = Body.safeParse(json);
        if (!parsed.success) return reply(400, "Invalid body");
        const b = parsed.data;
        const shop = (b.shop_domain ?? b.myshopify_domain ?? request.headers.get("x-shopify-shop-domain") ?? "").toLowerCase();
        if (!isShopDomain(shop)) return reply(400, "Invalid shop");
        const webhookId = request.headers.get("x-shopify-event-id") ?? request.headers.get("x-shopify-webhook-id");
        if (!webhookId) return reply(400, "Missing webhook id");

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { runComplianceWebhook } = await import("@/lib/shopify/compliance.server");
          await runComplianceWebhook(supabaseAdmin, {
            webhookId: `${app.id}:${webhookId}`,
            topic,
            app: app.id,
            payload: {
              shop_domain: shop,
              shop_id: topic === "app/uninstalled" ? (b.id ?? null) : (b.shop_id ?? null),
              data_request_id: b.data_request?.id ?? null,
              customer_id: b.customer?.id ?? null,
            },
          });
        } catch (e) {
          // 500 makes Shopify deliver again; the request is only logged once its work is done.
          console.error("shopify webhook", topic, shop, e);
          return reply(500, "Could not process");
        }
        return reply(200);
      },
    },
  },
});
