// Server-only: the Google Ads writes behind a reel's paused ad, each one recorded in the change log.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { dailyMetricRows, metricsQuery, statusQuery, type MetricRow } from "./campaign";
import { friendlyGoogleAdsError } from "./errors";
import { GoogleAdsError, mutateGoogleAds, searchGoogleAdsReport, type GoogleAdsAccess } from "./google-ads.server";
import { googleAdsAccess } from "./sync.server";

type Admin = SupabaseClient<Database>;

export async function logAdAction(admin: Admin, o: { workspaceId: string; userId: string | null; action: string; campaignId: string | null; request: Record<string, unknown>; response: Record<string, unknown>; success: boolean }) {
  const { error } = await admin.from("google_ads_action_log").insert({ workspace_id: o.workspaceId, user_id: o.userId, action: o.action, campaign_id: o.campaignId, request: o.request as never, response: o.response as never, success: o.success });
  if (error) console.error("Google Ads action log failed", error.message);
}

/** Runs one logged write. Returns Google's responses, or plain wording with Google's own text as details. */
export async function loggedMutate(admin: Admin, access: GoogleAdsAccess, o: { workspaceId: string; userId: string; action: string; campaignId: string; request: Record<string, unknown>; operations: unknown[] }) {
  try {
    const responses = await mutateGoogleAds(access, o.action, o.operations);
    await logAdAction(admin, { ...o, response: { results: responses.length }, success: true });
    return { ok: true as const, responses };
  } catch (e) {
    const info = e instanceof GoogleAdsError ? e.info : { message: "Something went wrong on our side." };
    if (!(e instanceof GoogleAdsError)) console.error(`Google Ads ${o.action} failed`, e instanceof Error ? e.message : "Unknown error");
    const f = friendlyGoogleAdsError(info);
    await logAdAction(admin, { ...o, response: { ...info }, success: false });
    return { ok: false as const, error: f.message, details: f.details };
  }
}

/** Saves the last 30 days of daily numbers for the ads we created, and picks up ads turned on or removed in Google Ads. */
export async function syncGoogleMetrics(admin: Admin, workspaceId: string) {
  const { access } = await googleAdsAccess(admin, workspaceId);
  const { data: camps } = await admin.from("google_ads_campaigns").select("id, google_campaign_id, status, currency").eq("workspace_id", workspaceId).eq("customer_id", access.customerId).not("google_campaign_id", "is", null).limit(500);
  const list = (camps ?? []).filter((c) => c.google_campaign_id);
  if (!list.length) return { campaigns: 0, days: 0 };
  const ids = list.map((c) => c.google_campaign_id as string);
  const ours = new Map(list.map((c) => [c.google_campaign_id as string, { id: c.id, workspaceId }]));
  const [metrics, states] = await Promise.all([searchGoogleAdsReport<MetricRow>(access, metricsQuery(ids)), searchGoogleAdsReport<MetricRow>(access, statusQuery(ids))]);
  const rows = dailyMetricRows(metrics, ours, list[0]?.currency ?? "USD").map((r) => ({ ...r, updated_at: new Date().toISOString() }));
  if (rows.length) {
    const { error } = await admin.from("google_ads_daily_metrics").upsert(rows, { onConflict: "campaign_id,day" });
    if (error) throw new Error("Couldn't save Google Ads results.");
  }
  const seen = new Map(states.map((s) => [String(s.campaign?.id ?? ""), s.campaign?.status ?? ""]));
  for (const c of list) {
    const status = seen.get(c.google_campaign_id as string) ?? "REMOVED";
    if ((status === "ENABLED" || status === "PAUSED" || status === "REMOVED") && status !== c.status) await admin.from("google_ads_campaigns").update({ status, updated_at: new Date().toISOString() }).eq("id", c.id);
  }
  return { campaigns: list.length, days: rows.length };
}
