import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { addRow, buildTree, dayInZone, emptyTotals, withRatios, type InsightRow, type TreeNode } from "./reporting";

const ws = z.object({ workspaceId: z.string().uuid() });
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function member(sb: any, workspaceId: string) { // eslint-disable-line @typescript-eslint/no-explicit-any
  const { data } = await sb.rpc("is_workspace_member", { _ws: workspaceId });
  if (!data) throw new Error("You don't have access to this workspace.");
}

/** Whether to show the Meta Ads nav link: connected with an ad account chosen. */
export const getMetaNav = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.parse(d))
  .handler(async ({ data, context }) => {
    await member(context.supabase, data.workspaceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("meta_connections").select("workspace_id").eq("workspace_id", data.workspaceId).maybeSingle();
    return { connected: !!row };
  });

export const getMetaReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.extend({ since: day.optional(), until: day.optional(), campaignId: z.string().regex(/^\d{1,30}$/).nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await member(context.supabase, data.workspaceId);
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: conn } = await supabaseAdmin.from("meta_connections")
      .select("ad_account_id, ad_account_name, ad_account_currency, ad_account_timezone, pixel_id, last_synced_at, status")
      .eq("workspace_id", data.workspaceId).maybeSingle();
    if (!conn) return { connected: false as const };
    const { data: canManage } = await context.supabase.rpc("is_workspace_admin", { _ws: data.workspaceId });
    const { data: wsRow } = await supabaseAdmin.from("workspaces").select("owner_id").eq("id", data.workspaceId).maybeSingle();
    const tz = conn.ad_account_timezone ?? "UTC";
    const until = data.until ?? dayInZone(tz, 0);
    const since = data.since ?? dayInZone(tz, 6);

    // Members read these through RLS.
    const [{ data: objects }, { data: jobs }] = await Promise.all([
      context.supabase.from("meta_objects").select("level, meta_id, parent_meta_id, name, effective_status, daily_budget_cents, lifetime_budget:raw->>lifetime_budget, reel_id").eq("workspace_id", data.workspaceId).in("level", ["campaign", "adset", "ad"]).not("effective_status", "in", '("DELETED","ARCHIVED")').limit(5000),
      context.supabase.from("meta_jobs").select("job_type, status, last_error").eq("workspace_id", data.workspaceId).in("status", ["queued", "running"]),
    ]);
    const rows: InsightRow[] = [];
    for (let from = 0; from < 50_000; from += 1000) {
      let q = context.supabase.from("meta_insights_daily").select("campaign_id, adset_id, ad_id, date, spend, impressions, reach, clicks, purchases, purchase_value")
        .eq("workspace_id", data.workspaceId).gte("date", since).lte("date", until).order("date").range(from, from + 999);
      if (data.campaignId) q = q.eq("campaign_id", data.campaignId);
      const { data: page } = await q;
      rows.push(...((page ?? []) as unknown as InsightRow[]));
      if (!page || page.length < 1000) break;
    }
    const totals = emptyTotals();
    const byDay = new Map<string, number>();
    for (const r of rows) { addRow(totals, r); byDay.set(r.date, (byDay.get(r.date) ?? 0) + Number(r.spend)); }
    const daily: Array<{ date: string; spend: number }> = [];
    for (let d = new Date(`${since}T00:00:00Z`); d <= new Date(`${until}T00:00:00Z`) && daily.length < 400; d = new Date(d.getTime() + 86_400_000)) {
      const k = d.toISOString().slice(0, 10);
      daily.push({ date: k, spend: Math.round((byDay.get(k) ?? 0) * 100) / 100 });
    }
    const objs = objects ?? [];
    const tree = buildTree(rows, objs);
    // Each row links to its reel: ads by their own reel, ad sets and campaigns by their first ad's reel.
    const adReel = new Map(objs.filter((o: any) => o.level === "ad" && o.reel_id).map((o: any) => [o.meta_id as string, o.reel_id as string]));
    const { reelLinks } = await import("./reels.server");
    const links = await reelLinks(supabaseAdmin, data.workspaceId, [...new Set(adReel.values())]);
    const attach = (n: TreeNode): TreeNode["reel"] => {
      const kids = n.children.map(attach);
      n.reel = n.level === "ad" ? links.get(adReel.get(n.id) ?? "") ?? null : kids.find(Boolean) ?? null;
      return n.reel;
    };
    tree.forEach(attach);
    const pausedAd = objs.find((o: any) => o.level === "ad" && o.reel_id && links.has(o.reel_id) && ["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"].includes(o.effective_status ?? ""));
    return {
      connected: true as const,
      adAccountName: conn.ad_account_name,
      hasAdAccount: !!conn.ad_account_id,
      currency: conn.ad_account_currency ?? "USD",
      timeZone: tz,
      hasPixel: !!conn.pixel_id,
      lastSyncedAt: conn.last_synced_at,
      syncing: (jobs ?? []).length > 0,
      canRefresh: !!canManage,
      isOwner: wsRow?.owner_id === context.userId,
      needsReconnect: conn.status === "needs_reconnect",
      since, until,
      campaigns: objs.filter((o) => o.level === "campaign").map((o) => ({ id: o.meta_id, name: o.name ?? o.meta_id })).sort((a, b) => a.name.localeCompare(b.name)),
      hasObjects: objs.length > 0 || rows.length > 0,
      totals: withRatios(totals),
      daily,
      goLiveAdId: pausedAd ? (pausedAd.meta_id as string) : null,
      goLiveKey: pausedAd ? links.get(pausedAd.reel_id as string)!.key : null,
      tree: data.campaignId ? tree.filter((t) => t.id === data.campaignId) : tree,
    };
  });

export const refreshMetaReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.parse(d))
  .handler(async ({ data, context }) => {
    await member(context.supabase, data.workspaceId);
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const { data: ok } = await context.supabase.rpc("is_workspace_admin", { _ws: data.workspaceId });
    if (!ok) return { ok: false as const, error: "Only account owners and admins can refresh." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { enqueueMetaJob } = await import("./sync.server");
    const { data: conn } = await supabaseAdmin.from("meta_connections").select("ad_account_id").eq("workspace_id", data.workspaceId).maybeSingle();
    if (!conn?.ad_account_id) return { ok: false as const, error: "Choose an ad account on Channels first." };
    await enqueueMetaJob(supabaseAdmin, data.workspaceId, "import");
    await enqueueMetaJob(supabaseAdmin, data.workspaceId, "insights_sync", { days: 2 });
    return { ok: true as const };
  });
