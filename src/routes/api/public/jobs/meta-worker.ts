import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** Every minute: runs up to three due Meta jobs (import, insights sync steps). */
export const Route = createFileRoute("/api/public/jobs/meta-worker")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { runMetaWorker } = await import("@/lib/meta/sync.server");
        const results = await runMetaWorker(supabaseAdmin);
        return Response.json({ ran: results.length });
      },
    },
  },
});
