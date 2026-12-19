import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** 03:00 UTC: queue a structure import and a rolling 28-day insights re-pull per connected Meta workspace, then Google Ads daily results and due deletions. */
export const Route = createFileRoute("/api/public/jobs/meta-nightly")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { enqueueMetaSync } = await import("@/lib/meta/sync.server");
        const { data } = await supabaseAdmin.from("meta_connections").select("workspace_id").eq("status", "active").not("ad_account_id", "is", null);
        for (const r of data ?? []) await enqueueMetaSync(supabaseAdmin, r.workspace_id, 28);
        // Google Ads rides the same daily run: save yesterday's numbers for ads made here, then delete what disconnected workspaces left 30 days ago.
        const { syncGoogleMetrics } = await import("@/lib/google-ads/campaign.server");
        const { runGooglePurges } = await import("@/lib/google-ads/purge.server");
        const { data: google } = await supabaseAdmin.from("google_ads_connections").select("workspace_id").eq("status", "active").not("customer_id", "is", null).limit(200);
        let googleSynced = 0;
        for (const g of google ?? []) {
          try { if ((await syncGoogleMetrics(supabaseAdmin, g.workspace_id)).campaigns) googleSynced += 1; }
          catch (e) { console.error("Google Ads daily results failed", e instanceof Error ? e.message : "Unknown error"); }
        }
        const googlePurged = await runGooglePurges(supabaseAdmin).catch(() => 0);
        return Response.json({ queued: data?.length ?? 0, googleSynced, googlePurged });
      },
    },
  },
});
