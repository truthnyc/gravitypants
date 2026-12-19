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

const wsOnly = z.object({ workspaceId: z.string().uuid() });
/** Saved daily numbers for the ads made in Gravity Pants, read as the signed-in person. */
export const getGoogleAdsCreated = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => wsOnly.parse(d))
  .handler(async ({ data, context }) => {
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const [{ data: ads }, { data: totals }] = await Promise.all([
      context.supabase.from("google_ads_campaigns").select("id, project_id, name, status, daily_budget_micros, currency, created_at").eq("workspace_id", data.workspaceId).in("status", ["PAUSED", "ENABLED", "REMOVED"]).order("created_at", { ascending: false }).limit(200),
      context.supabase.from("google_ads_campaign_totals").select("campaign_id, impressions, views, clicks, conversions, cost_micros, updated_at").eq("workspace_id", data.workspaceId).limit(1000),
    ]);
    const byId = new Map((totals ?? []).map((t) => [t.campaign_id, t]));
    const updatedAt = (totals ?? []).map((t) => t.updated_at ?? "").sort().pop() || null;
    return { updatedAt, ads: (ads ?? []).map((a) => {
      const t = byId.get(a.id);
      return { id: a.id, projectId: a.project_id, name: a.name, status: a.status, budgetMicros: Number(a.daily_budget_micros), currency: a.currency,
        impressions: Number(t?.impressions ?? 0), views: Number(t?.views ?? 0), clicks: Number(t?.clicks ?? 0), conversions: Number(t?.conversions ?? 0), costMicros: Number(t?.cost_micros ?? 0) };
    }) };
  });

/** Pulls the latest numbers from Google now, on top of the daily pull. */
export const refreshGoogleAdsCreated = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => wsOnly.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { syncGoogleMetrics } = await import("./campaign.server");
    try { await syncGoogleMetrics(supabaseAdmin, data.workspaceId); return { ok: true }; }
    catch (e) {
      const { GoogleAdsError } = await import("./google-ads.server");
      if (!(e instanceof GoogleAdsError)) console.error("Google Ads results refresh failed", e instanceof Error ? e.message : "Unknown error");
      return { ok: false, error: "Google Ads couldn't return the latest results. Try again in a moment, or check the connection on Channels." };
    }
  });
