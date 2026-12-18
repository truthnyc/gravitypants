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
        const { refreshReviewAds } = await import("@/lib/meta/publish.server");
        await refreshReviewAds(supabaseAdmin).catch((e: unknown) => console.error("Meta review refresh failed", e instanceof Error ? e.message : "Unknown error"));
        // Google Ads videos still processing are checked here too, so no second per-minute job is needed.
        const { runGoogleAdsWorker } = await import("@/lib/google-ads/sync.server");
        await runGoogleAdsWorker(supabaseAdmin).catch((e: unknown) => console.error("Google Ads worker failed", e instanceof Error ? e.message : "Unknown error"));
        return Response.json({ ran: results.length });
      },
    },
  },
});
