import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** 03:00 UTC: queue a structure import and a rolling 28-day insights re-pull per connected workspace. */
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
        return Response.json({ queued: data?.length ?? 0 });
      },
    },
  },
});
