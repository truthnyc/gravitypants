import { createFileRoute } from "@tanstack/react-router";
import { safeClaimReturn } from "@/lib/directory/reel-claim";
import { adminGraphql, encryptToken, exchangeAuthCode, isAllowedReturnOrigin, isShopDomain, stateApp, tokenExpiry, verifyOAuthHmac, verifyState } from "@/lib/shopify/shopify.server";
import { appById } from "@/lib/shopify/apps.server";
import { saveWebConnection, SHOP_IDENTITY_QUERY, shopIdentity, type ConnectionStore, type ShopIdentityData } from "@/lib/shopify/web-connect.server";

// Shopify sends the store owner back here after they approve "Connect your store" on Channels.
// Trusted only after both Shopify's HMAC and our own signed state check out.
const back = (origin: string, status: string, ret?: string | null) => Response.redirect(`${origin}${safeClaimReturn(ret) ?? "/app/channels"}?shopify=${status}`, 302);

export const Route = createFileRoute("/api/public/shopify/connect")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const origin = `${url.hostname === "localhost" ? url.protocol : "https:"}//${url.host}`;
        const p = url.searchParams;
        // The app that started the flow is named in the state; that app's secret must verify both
        // Shopify's HMAC and the state itself, so naming another app gains nothing.
        const app = appById(stateApp(p.get("state") ?? ""));
        const tokenKey = process.env["SHOPIFY_TOKEN_KEY"];
        if (!app || !tokenKey) return back(origin, "error");
        const { apiKey, secret } = app;
        const shop = p.get("shop") ?? "";
        const code = p.get("code") ?? "";
        if (!isShopDomain(shop) || !code || !(await verifyOAuthHmac(p, secret))) return back(origin, "error");
        const st = await verifyState(p.get("state") ?? "", secret);
        // The typed address only started OAuth. Shopify returns the store's permanent domain here,
        // which differs from a renamed (branded) myshopify name, so it is not compared with st.shop.
        if (!st) return back(origin, "expired");
        const returnOrigin = st.origin && isAllowedReturnOrigin(st.origin) ? st.origin : origin;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: member } = await supabaseAdmin.from("workspace_members").select("user_id").eq("workspace_id", st.ws).eq("user_id", st.uid).maybeSingle();
          if (!member) return back(returnOrigin, "error", st.ret);
          const { requireTeamChannelPlan } = await import("@/lib/stillframe/channel-access.server");
          await requireTeamChannelPlan(supabaseAdmin, st.ws);
          const pair = await exchangeAuthCode(shop, code, apiKey, secret);
          const id = shopIdentity(await adminGraphql<ShopIdentityData>(shop, pair.access_token, SHOP_IDENTITY_QUERY));
          const tokens = {
            access_token: await encryptToken(pair.access_token, tokenKey),
            refresh_token: pair.refresh_token ? await encryptToken(pair.refresh_token, tokenKey) : null,
            token_expires_at: tokenExpiry(pair.expires_in),
            refresh_token_expires_at: tokenExpiry(pair.refresh_token_expires_in),
            scopes: pair.scope,
          };
          const ok = ({ error }: { error: unknown }) => { if (error) throw error; };
          const store: ConnectionStore = {
            findByDomain: async (domain) => (await supabaseAdmin.from("shopify_shops").select("id").eq("shop_domain", domain).maybeSingle()).data,
            findByGid: async (gid) => (await supabaseAdmin.from("shopify_shops").select("id").eq("shop_gid", gid).maybeSingle()).data,
            unlinkOthers: async (ws, keepId) => {
              const q = supabaseAdmin.from("shopify_shops").update({ web_workspace_id: null }).eq("web_workspace_id", ws);
              ok(await (keepId ? q.neq("id", keepId) : q));
            },
            update: async (rowId, fields) => ok(await supabaseAdmin.from("shopify_shops").update(fields as never).eq("id", rowId)),
            insert: async (fields) => ok(await supabaseAdmin.from("shopify_shops").insert(fields as never)),
          };
          await saveWebConnection(store, st.ws, id, { ...tokens, app: app.id });
          return back(returnOrigin, "connected", st.ret);
        } catch (e) {
          console.error("shopify web connect", shop, e);
          return back(returnOrigin, "error", st.ret);
        }
      },
    },
  },
});
