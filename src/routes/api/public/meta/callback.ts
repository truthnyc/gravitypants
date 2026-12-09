import { createFileRoute } from "@tanstack/react-router";
import { isAllowedOrigin, onlyOne } from "@/lib/meta/meta";

// Meta sends the brand back here after the Facebook Login for Business dialog.
// Trusted only after our own signed, workspace-bound state checks out.
export const Route = createFileRoute("/api/public/meta/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const here = `${url.hostname === "localhost" ? url.protocol : "https:"}//${url.host}`;
        const back = (origin: string, status: string, step?: string) => {
          const target = new URL("/app/channels", origin);
          target.searchParams.set("meta", status);
          if (step) target.searchParams.set("step", step);
          return Response.redirect(target, 302);
        };
        const { metaEnv, verifyMetaState, exchangeMetaCode, discoverAssets, encryptMetaToken, MetaStepError } = await import("@/lib/meta/meta.server");
        const env = metaEnv();
        if (!env) return back(here, "error", "configuration");
        const p = url.searchParams;
        if (p.get("error")) {
          const detail = `${p.get("error") ?? ""} ${p.get("error_reason") ?? ""} ${p.get("error_description") ?? ""}`.toLowerCase();
          const missing = detail.includes("permission") && !detail.includes("cancel");
          return back(here, missing ? "missing_permissions" : "cancelled", missing ? "permissions" : "dialog");
        }
        const code = p.get("code") ?? "";
        const st = await verifyMetaState(p.get("state") ?? "", env.secret);
        if (!st) return back(here, "expired", "state");
        if (!isAllowedOrigin(st.origin) || !code || code.length > 2000) return back(st.origin, "error", "request");
        let currentStep = "token_exchange";
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          currentStep = "workspace";
          const { data: member } = await supabaseAdmin.from("workspace_members").select("user_id").eq("workspace_id", st.ws).eq("user_id", st.uid).maybeSingle();
          if (!member) return back(st.origin, "error", "workspace");
          const { requireTeamChannelPlan } = await import("@/lib/stillframe/channel-access.server");
          currentStep = "plan";
          await requireTeamChannelPlan(supabaseAdmin, st.ws);
          currentStep = "token_exchange";
          const token = await exchangeMetaCode(code, env);
          currentStep = "discovery";
          const { me, assets, health } = await discoverAssets(token);
          const acc = onlyOne(assets.adAccounts);
          const page = onlyOne(assets.pages);
          const ig = onlyOne(assets.instagram);
          const px = onlyOne(assets.pixels);
          currentStep = "encryption";
          const tokenEnc = await encryptMetaToken(token, env.tokenKey);
          currentStep = "save";
          const { error } = await supabaseAdmin.from("meta_connections").upsert({
            workspace_id: st.ws,
            token_enc: tokenEnc,
            meta_user_id: me.id,
            meta_user_name: me.name ?? null,
            assets: assets as never,
            status: "active",
            client_business_id: health.clientBusinessId,
            client_business_name: health.clientBusinessName,
            permissions: health.permissions as never,
            health_checked_at: health.checkedAt,
            ad_account_id: acc?.id ?? null, ad_account_name: acc?.name ?? null,
            page_id: page?.id ?? null, page_name: page?.name ?? null,
            instagram_id: ig?.id ?? null, instagram_name: ig?.name ?? null,
            pixel_id: px?.id ?? null,
            connected_by: st.uid,
            connected_at: new Date().toISOString(),
          });
          if (error) throw error;
          if (acc) {
            const { enqueueMetaSync } = await import("@/lib/meta/sync.server");
            await enqueueMetaSync(supabaseAdmin, st.ws).catch((e: unknown) => console.error("Meta sync enqueue failed", e instanceof Error ? e.message : "Unknown error"));
          }
          return back(st.origin, "connected");
        } catch (e) {
          const step = e instanceof MetaStepError ? e.step : currentStep;
          if (!(e instanceof MetaStepError)) console.error(`Meta connect ${step} failed`, e instanceof Error ? e.message : "Unknown error");
          return back(st.origin, "error", step);
        }
      },
    },
  },
});
