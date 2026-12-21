import { createFileRoute } from "@tanstack/react-router";
import {
  adminGraphql,
  encryptToken,
  exchangeOfflineToken,
  SHOP_BRAND_QUERY,
  tokenExpiry,
  verifySessionTokenForApps,
  type OfflineTokenPair,
} from "@/lib/shopify/shopify.server";
import { shopifyApps, type ShopifyApp } from "@/lib/shopify/apps.server";

type ShopBasics = {
  shop: {
    name: string;
    myshopifyDomain: string;
    primaryDomain: { url: string };
  };
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

// Public route, but every call must carry a valid App Bridge session token signed with the secret of the app named in its `aud`.
export const Route = createFileRoute("/api/public/shopify/auth")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apps = shopifyApps();
        const tokenKey = process.env["SHOPIFY_TOKEN_KEY"];
        if (!apps.length || !tokenKey) return json({ error: "Shopify app is not configured yet." }, 503);

        const auth = request.headers.get("authorization") ?? "";
        const sessionToken = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        let shop: string;
        let app: ShopifyApp;
        try {
          ({ shop, app } = await verifySessionTokenForApps(sessionToken, apps));
        } catch (e) {
          return json({ error: (e as Error).message }, 401);
        }

        let pair: OfflineTokenPair;
        try {
          pair = await exchangeOfflineToken(shop, sessionToken, app.apiKey, app.secret);
        } catch (e) {
          console.error("shopify-auth exchange", e);
          return json({ error: (e as Error).message }, 502);
        }

        // This route runs on every app open; it is an install or reinstall only when no live store row exists yet.
        let fresh = false;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: before } = await supabaseAdmin.from("shopify_shops").select("uninstalled_at").eq("shop_domain", shop).maybeSingle();
          fresh = !before || Boolean(before.uninstalled_at);
          const { error } = await supabaseAdmin.from("shopify_shops").upsert(
            {
              shop_domain: shop,
              app: app.id,
              access_token: await encryptToken(pair.access_token, tokenKey),
              refresh_token: pair.refresh_token ? await encryptToken(pair.refresh_token, tokenKey) : null,
              token_expires_at: tokenExpiry(pair.expires_in),
              refresh_token_expires_at: tokenExpiry(pair.refresh_token_expires_in),
              scopes: pair.scope,
              uninstalled_at: null,
            },
            { onConflict: "shop_domain" },
          );
          if (error) throw new Error(`Could not save shop: ${error.message}`);
        } catch (e) {
          console.error("shopify-auth save", e);
          return json({ error: (e as Error).message }, 502);
        }

        // The install already succeeded: everything below is optional, so a failed
        // lookup must never surface to the merchant as "Couldn't connect".
        // TODO: real branding (logo, squareLogo, colors) lives in shop.brand on the
        // Storefront API, not the Admin API — fetch it there in a later step.
        let name = shop;
        try {
          const data = await adminGraphql<ShopBasics>(shop, pair.access_token, SHOP_BRAND_QUERY);
          name = data.shop.name || shop;
        } catch (e) {
          console.error("shopify-auth basics", e);
        }

        // Optional: shop logo/colours via the Storefront API. Logged and ignored on failure.
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: row } = await supabaseAdmin.from("shopify_shops").select("workspace_id").eq("shop_domain", shop).maybeSingle();
          let ws = row?.workspace_id as string | null;
          if (!ws) ws = ((await supabaseAdmin.rpc("ensure_shop_workspace" as never, { _shop: shop } as never)).data as unknown as string) ?? null;
          // Install or reinstall of the App Store app: forget any earlier plan, then ask Shopify afresh.
          if (ws && fresh && app.id === "public") {
            try {
              const { clearShopPlan, checkShopPlan } = await import("@/lib/shopify/app-pricing.server");
              await clearShopPlan(supabaseAdmin, shop, ws);
              await checkShopPlan({ shop, app: app.id, ws, admin: supabaseAdmin, accessToken: async () => pair.access_token }, true);
            } catch (e) {
              console.error("shopify-auth plan", e);
            }
          }
          if (ws) {
            const { syncShopBranding } = await import("@/lib/shopify/branding.server");
            await syncShopBranding(supabaseAdmin, shop, ws, pair.access_token, tokenKey);
          }
        } catch (e) {
          console.error("shopify-auth branding", e);
        }

        return json({ shop, name, logo: null, colors: null });
      },
    },
  },
});
