import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** The Shopify API key (client id) is public by design; App Bridge needs the client id of the app that is
 *  loading the page. Stores saved as the custom app get its key; everyone else gets the public app's. */
export const getShopifyConfig = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ shop: z.string().max(200).optional() }).optional().parse(d))
  .handler(async ({ data }) => {
    const { embeddedApiKey, shopifyApps } = await import("./apps.server");
    const { isShopDomain } = await import("./shopify.server");
    const apps = shopifyApps();
    const shop = (data?.shop ?? "").toLowerCase();
    let rowApp: string | null = null;
    if (isShopDomain(shop) && apps.length > 1) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      rowApp = (await supabaseAdmin.from("shopify_shops").select("app").eq("shop_domain", shop).maybeSingle()).data?.app ?? null;
    }
    return { apiKey: embeddedApiKey(rowApp, apps) };
  });
