import { createFileRoute } from "@tanstack/react-router";
import { isAllowedOrigin } from "@/lib/meta/meta";

// Google sends the brand back here after sign-in. Nothing is trusted until our own signed,
// workspace-bound state checks out and the signer is still the workspace owner.
export const Route = createFileRoute("/api/public/google-ads/connect")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const here = `${url.hostname === "localhost" ? url.protocol : "https:"}//${url.host}`;
        const back = (origin: string, status: string, step?: string) => {
          const target = new URL("/app/channels", origin);
          target.searchParams.set("google", status);
          if (step) target.searchParams.set("gstep", step);
          return Response.redirect(target, 302);
        };
        const { googleAdsEnv, verifyGoogleAdsState, exchangeGoogleCode, discoverGoogleAdsAccounts, encryptGoogleToken, GoogleAdsError } = await import("@/lib/google-ads/google-ads.server");
        const env = googleAdsEnv();
        if (!env) return back(here, "error", "configuration");
        const p = url.searchParams;
        const st = await verifyGoogleAdsState(p.get("state") ?? "", env.secret);
        if (!st || !isAllowedOrigin(st.origin)) return back(here, "expired");
        if (p.get("error")) return back(st.origin, "cancelled");
        const code = p.get("code") ?? "";
        if (!code || code.length > 2000) return back(st.origin, "error", "request");
        let step = "workspace";
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: w } = await supabaseAdmin.from("workspaces").select("owner_id").eq("id", st.ws).maybeSingle();
          if (w?.owner_id !== st.uid) return back(st.origin, "error", "workspace");
          const { requireTeamChannelPlan } = await import("@/lib/stillframe/channel-access.server");
          step = "plan";
          await requireTeamChannelPlan(supabaseAdmin, st.ws);
          step = "token_exchange";
          const tok = await exchangeGoogleCode(code, env);
          if (!tok.hasAdsScope) return back(st.origin, "missing_permissions");
          if (!tok.refreshToken) return back(st.origin, "error", "refresh_token");
          step = "discovery";
          const accounts = await discoverGoogleAdsAccounts(tok.accessToken, env);
          if (!accounts.length) return back(st.origin, "no_accounts");
          const only = accounts.length === 1 ? accounts[0] : undefined;
          step = "encryption";
          const tokenEnc = await encryptGoogleToken(tok.refreshToken, env);
          step = "save";
          // Reconnecting keeps the chosen account when the new sign-in can still reach it.
          const { data: prev } = await supabaseAdmin.from("google_ads_connections").select("customer_id").eq("workspace_id", st.ws).maybeSingle();
          const pick = accounts.find((a) => a.id === prev?.customer_id) ?? only;
          const { error } = await supabaseAdmin.from("google_ads_connections").upsert({
            workspace_id: st.ws, token_enc: tokenEnc, google_email: tok.email, accounts: accounts as never, status: "active",
            customer_id: pick?.id ?? null, customer_name: pick?.name ?? null, login_customer_id: pick?.managerId ?? null, currency: pick?.currency ?? null, time_zone: pick?.timeZone ?? null,
            connected_by: st.uid, connected_at: new Date().toISOString(), updated_at: new Date().toISOString(),
          });
          if (error) throw error;
          return back(st.origin, "connected");
        } catch (e) {
          const failed = e instanceof GoogleAdsError && (e.step === "discovery" || e.step === "token_exchange") ? e.step : step;
          if (!(e instanceof GoogleAdsError)) console.error(`Google Ads connect ${failed} failed`, e instanceof Error ? e.message : "Unknown error");
          return back(st.origin, "error", failed);
        }
      },
    },
  },
});
