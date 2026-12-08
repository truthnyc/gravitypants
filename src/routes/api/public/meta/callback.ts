import { createFileRoute } from "@tanstack/react-router";
import { isAllowedOrigin, META_CALLBACK_PATH, onlyOne } from "@/lib/meta/meta";

// Meta sends the brand back here after the Facebook Login for Business dialog.
// Trusted only after our own signed, workspace-bound state checks out.
export const Route = createFileRoute("/api/public/meta/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const here = `${url.hostname === "localhost" ? url.protocol : "https:"}//${url.host}`;
        const back = (origin: string, status: string) => Response.redirect(`${origin}/app/brand-home?meta=${status}`, 302);
        const { metaEnv, verifyMetaState, exchangeMetaCode, discoverAssets, encryptMetaToken } = await import("@/lib/meta/meta.server");
        const env = metaEnv();
        if (!env) return back(here, "error");
        const p = url.searchParams;
        if (p.get("error")) return back(here, "cancelled");
        const code = p.get("code") ?? "";
        const st = await verifyMetaState(p.get("state") ?? "", env.secret);
        if (!st) return back(here, "expired");
        if (!isAllowedOrigin(st.origin) || st.origin !== here || !code || code.length > 2000) return back(here, "error");
        try {
          const token = await exchangeMetaCode(code, `${st.origin}${META_CALLBACK_PATH}`, env);
          const { me, assets } = await discoverAssets(token);
          const acc = onlyOne(assets.adAccounts);
          const page = onlyOne(assets.pages);
          const ig = onlyOne(assets.instagram);
          const px = onlyOne(assets.pixels);
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: member } = await supabaseAdmin.from("workspace_members").select("user_id").eq("workspace_id", st.ws).eq("user_id", st.uid).maybeSingle();
          if (!member) return back(here, "error");
          const { error } = await supabaseAdmin.from("meta_connections").upsert({
            workspace_id: st.ws,
            token_enc: await encryptMetaToken(token, env.tokenKey),
            meta_user_id: me.id,
            meta_user_name: me.name ?? null,
            assets: assets as never,
            ad_account_id: acc?.id ?? null, ad_account_name: acc?.name ?? null,
            page_id: page?.id ?? null, page_name: page?.name ?? null,
            instagram_id: ig?.id ?? null, instagram_name: ig?.name ?? null,
            pixel_id: px?.id ?? null,
            connected_by: st.uid,
            connected_at: new Date().toISOString(),
          });
          if (error) throw error;
          return back(here, "connected");
        } catch (e) {
          console.error("meta connect", e);
          return back(here, "error");
        }
      },
    },
  },
});
