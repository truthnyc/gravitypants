import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getGoogleAdsReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ workspaceId: z.string().uuid(), range: z.enum(["7", "28", "90", "custom"]), from: z.string().max(10).default(""), to: z.string().max(10).default(""), campaignId: z.string().regex(/^\d{1,30}$/).nullable().default(null) }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    // Privileged token access only after caller-scoped membership and plan checks.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: connection, error } = await supabaseAdmin.from("google_ads_connections").select("customer_id, status").eq("workspace_id", data.workspaceId).maybeSingle();
    if (error) throw new Error("Couldn't read your Google Ads connection.");
    if (!connection) return { status: "disconnected" as const };
    if (!connection.customer_id) return { status: "no_account" as const };
    if (connection.status === "needs_reconnect") return { status: "reconnect" as const };
    const { googleAdsAccess } = await import("./sync.server");
    const { readGoogleReport } = await import("./reporting.server");
    const { GoogleAdsError } = await import("./google-ads.server");
    const { friendlyGoogleAdsError } = await import("./errors");
    try {
      const { access } = await googleAdsAccess(supabaseAdmin, data.workspaceId);
      return await readGoogleReport(access, data);
    } catch (e) {
      if (e instanceof GoogleAdsError) {
        const f = friendlyGoogleAdsError(e.info);
        if (f.reconnect) return { status: "reconnect" as const };
        return { status: "error" as const, message: "Google Ads couldn't return these results. Try Refresh, or check your account access on Channels.", details: f.details };
      }
      console.error("Google Ads report failed", e instanceof Error ? e.message : "Unknown error");
      return { status: "error" as const, message: "Google Ads results couldn't load. Try Refresh in a moment.", details: null };
    }
  });