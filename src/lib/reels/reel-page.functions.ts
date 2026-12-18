// Reel page data. The summary is one small read of our own tables (no outside services); each tab has its own lazy read,
// and download links are signed only on click. All reads run as the signed-in person, so workspace RLS applies.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mainPhoto } from "@/lib/stillframe/main-photo";
import { movementLabel } from "@/lib/stillframe/movement-label";
import { placeholderPhotos } from "@/lib/stillframe/placeholder-text";
import { fileInfo } from "./reel-page";

const base = z.object({ workspaceId: z.string().uuid(), id: z.string().uuid() });
const MEDIA = "media";

export type ReelSummary = {
  id: string; name: string; formats: string[]; primaryFormat: string; durationSec: number; exported: boolean; onAimante: boolean;
  channels: string[]; metaStatus: string | null; views7d: number; roas28d: number | null; tags: string[]; archived: boolean;
  updatedAt: string; poster: string | null; previewPath: string | null;
  collections: { id: string; name: string; member: boolean }[];
  ads: { id: string; name: string; status: string | null; dailyBudgetCents: number | null; spend: number; adsetId: string | null; creativeId: string | null }[];
  sends: number; lastSynced: string | null; placeholders: number[];
};

export const getReelSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.parse(d))
  .handler(async ({ data, context }): Promise<ReelSummary | null> => {
    const db = context.supabase;
    const [{ data: p }, { data: cols }, { data: items }, { data: ads }, { count: sends }, { data: frames }] = await Promise.all([
      db.from("projects").select("id,name,formats,primary_format,duration_sec,exported,on_aimante,channels,meta_status,views_7d,roas_28d,tags,archived_at,updated_at,thumb_path,thumbnail_url,preview_path,deleted_at,workspace_id").eq("id", data.id).eq("workspace_id", data.workspaceId).maybeSingle(),
      db.from("reel_collections").select("id,name").eq("workspace_id", data.workspaceId).order("name"),
      db.from("reel_collection_items").select("collection_id").eq("project_id", data.id),
      db.from("meta_objects").select("meta_id,name,effective_status,status,daily_budget_cents,parent_meta_id,synced_at,raw->creative").eq("workspace_id", data.workspaceId).eq("level", "ad").eq("reel_id", data.id).not("effective_status", "in", '("DELETED","ARCHIVED")'),
      db.from("reel_channel_sends").select("id", { count: "exact", head: true }).eq("project_id", data.id),
      db.from("frames").select("sort_order,headline,subline,format_overrides").eq("project_id", data.id).order("sort_order"),
    ]);
    if (!p || p.deleted_at) return null;
    const adIds = (ads ?? []).map((a) => a.meta_id);
    const spend = new Map<string, number>();
    if (adIds.length) {
      const { data: ins } = await db.from("meta_insights_daily").select("ad_id,spend").eq("workspace_id", data.workspaceId).in("ad_id", adIds).limit(5000);
      for (const r of ins ?? []) spend.set(r.ad_id as string, (spend.get(r.ad_id as string) ?? 0) + Number(r.spend ?? 0));
    }
    // Only the poster is signed on load.
    let poster: string | null = null;
    const big = p.thumb_path?.replace(/320\.webp$/, "640.webp");
    if (big) poster = (await db.storage.from("reel-thumbnails").createSignedUrl(big, 7 * 86_400)).data?.signedUrl ?? null;
    else if (p.thumbnail_url) poster = /^https?:/.test(p.thumbnail_url) ? p.thumbnail_url : (await db.storage.from(MEDIA).createSignedUrl(p.thumbnail_url, 3600)).data?.signedUrl ?? null;
    const memberOf = new Set((items ?? []).map((i) => i.collection_id));
    const synced = (ads ?? []).map((a) => a.synced_at as string).sort().pop() ?? null;
    return {
      id: p.id, name: p.name || "Untitled reel", formats: p.formats ?? [], primaryFormat: p.primary_format, durationSec: Number(p.duration_sec ?? 0),
      exported: p.exported, onAimante: p.on_aimante, channels: p.channels ?? [], metaStatus: p.meta_status, views7d: p.views_7d,
      roas28d: p.roas_28d == null ? null : Number(p.roas_28d), tags: p.tags ?? [], archived: !!p.archived_at, updatedAt: p.updated_at,
      poster, previewPath: p.preview_path,
      collections: (cols ?? []).map((c) => ({ id: c.id, name: c.name, member: memberOf.has(c.id) })),
      ads: (ads ?? []).map((a) => ({ id: a.meta_id, name: a.name ?? "Meta ad", status: a.effective_status ?? a.status, dailyBudgetCents: a.daily_budget_cents, spend: spend.get(a.meta_id) ?? 0, adsetId: a.parent_meta_id, creativeId: ((a as { creative?: { id?: string } | null }).creative?.id) ?? null })),
      sends: sends ?? 0, lastSynced: synced,
      placeholders: placeholderPhotos((frames ?? []) as { headline?: { text?: string | null } | null; subline?: { text?: string | null } | null }[]),
    };
  });

export const updateReelInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.extend({ name: z.string().trim().min(1).max(120).optional(), tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(20).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const patch: { name?: string; tags?: string[] } = {};
    if (data.name) patch.name = data.name;
    if (data.tags) patch.tags = [...new Set(data.tags)];
    const { error } = await context.supabase.from("projects").update(patch).eq("id", data.id).eq("workspace_id", data.workspaceId);
    if (error) throw new Error("That change couldn't be saved. Try again.");
    return { ok: true };
  });

export type ReelExportFile = { path: string; name: string; stamp: string; bytes: number; createdAt: string | null; width: number | null; height: number | null; ratio: string; kind: string };
/** Lists this reel's saved export files, newest first. Nothing is signed here. */
export const getReelExports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.parse(d))
  .handler(async ({ data, context }): Promise<ReelExportFile[]> => {
    const db = context.supabase;
    const root = `${data.workspaceId}/exports/${data.id}`;
    const { data: stamps } = await db.storage.from(MEDIA).list(root, { limit: 100, sortBy: { column: "name", order: "desc" } });
    const dirs = (stamps ?? []).filter((s) => !s.id).map((s) => s.name).slice(0, 20);
    const lists = await Promise.all(dirs.map(async (s) => ({ s, files: (await db.storage.from(MEDIA).list(`${root}/${s}`, { limit: 100 })).data ?? [] })));
    return lists.flatMap(({ s, files }) => files.filter((f) => f.id).map((f) => {
      const i = fileInfo(f.name);
      return { path: `${root}/${s}/${f.name}`, name: f.name, stamp: s, bytes: Number((f.metadata as { size?: number } | null)?.size ?? 0), createdAt: f.created_at ?? null, width: i.width, height: i.height, ratio: i.ratio, kind: i.kind };
    }));
  });

/** Signs one export file for download, only for this reel's own export folder. */
export const signReelDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.extend({ path: z.string().max(400) }).parse(d))
  .handler(async ({ data, context }) => {
    const prefix = `${data.workspaceId}/exports/${data.id}/`;
    if (!data.path.startsWith(prefix) || data.path.includes("..")) throw new Error("That file isn't part of this reel.");
    const name = data.path.split("/").pop()!;
    const { data: s, error } = await context.supabase.storage.from(MEDIA).createSignedUrl(data.path, 300, { download: name });
    if (error || !s) throw new Error("That file couldn't be found. It may have passed the 30-day limit.");
    return { url: s.signedUrl, name };
  });

/** Signs one export file for in-page playback (no download header). */
export const signReelPlayback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.extend({ path: z.string().max(400) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!data.path.startsWith(`${data.workspaceId}/exports/${data.id}/`) || data.path.includes("..")) throw new Error("That file isn't part of this reel.");
    const { data: s } = await context.supabase.storage.from(MEDIA).createSignedUrl(data.path, 3600);
    return { url: s?.signedUrl ?? null };
  });

export const getReelFrames = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const [{ data: rows }, { data: proj }] = await Promise.all([
      db.from("frames").select("id,duration_sec,photo,format_overrides,sort_order").eq("project_id", data.id).order("sort_order"),
      db.from("projects").select("primary_format").eq("id", data.id).maybeSingle(),
    ]);
    // Photos are independent by size: show what the main size shows, not the slide's base photo.
    const list = (rows ?? []).map((f) => ({ ...f, shown: mainPhoto(f, proj?.primary_format) }));
    const paths = list.map((f) => f.shown.path).filter((x): x is string => !!x);
    const signed = new Map<string, string>();
    if (paths.length) for (const s of (await db.storage.from(MEDIA).createSignedUrls(paths, 3600)).data ?? []) if (s.path && s.signedUrl) signed.set(s.path, s.signedUrl);
    return list.map((f) => {
      const ph = f.shown as { path?: string; movement?: string };
      const m = movementLabel(ph);
      return { id: f.id, photoUrl: ph.path ? signed.get(ph.path) ?? null : null, seconds: Number(f.duration_sec), custom: m.custom, movement: m.text };
    });
  });

export const getReelChannels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows } = await context.supabase.from("reel_channel_sends").select("id,channel,target,file_name,sent_at").eq("project_id", data.id).eq("workspace_id", data.workspaceId).order("sent_at", { ascending: false }).limit(100);
    return (rows ?? []).map((r) => ({ id: r.id, channel: r.channel, target: r.target, fileName: r.file_name, sentAt: r.sent_at }));
  });

/** Daily results for this reel's Meta ads over the last 28 days, from the synced table. */
export const getReelResults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => base.parse(d))
  .handler(async ({ data, context }) => {
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const db = context.supabase;
    const { data: ads } = await db.from("meta_objects").select("meta_id,synced_at").eq("workspace_id", data.workspaceId).eq("level", "ad").eq("reel_id", data.id);
    const ids = (ads ?? []).map((a) => a.meta_id);
    const since = new Date(Date.now() - 28 * 86_400_000).toISOString().slice(0, 10);
    const days = new Map<string, { date: string; spend: number; impressions: number; clicks: number; purchases: number; value: number }>();
    if (ids.length) {
      const { data: rows } = await db.from("meta_insights_daily").select("date,spend,impressions,clicks,purchases,purchase_value,synced_at").eq("workspace_id", data.workspaceId).in("ad_id", ids).gte("date", since).limit(5000);
      for (const r of rows ?? []) {
        const d = days.get(r.date) ?? { date: r.date, spend: 0, impressions: 0, clicks: 0, purchases: 0, value: 0 };
        d.spend += Number(r.spend ?? 0); d.impressions += Number(r.impressions ?? 0); d.clicks += Number(r.clicks ?? 0); d.purchases += Number(r.purchases ?? 0); d.value += Number(r.purchase_value ?? 0);
        days.set(r.date, d);
      }
    }
    return { series: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)), lastSynced: (ads ?? []).map((a) => a.synced_at as string).sort().pop() ?? null, hasAds: ids.length > 0 };
  });

/** Which send channels this workspace has connected, plus the caller's role for Meta owner rules. Reads our tables only. */
export const getReelConnections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: me } = await context.supabase.from("workspace_members").select("role").eq("workspace_id", data.workspaceId).eq("user_id", context.userId).maybeSingle();
    if (!me) throw new Error("You don't have access to this workspace.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: k }, { data: s }, { data: w }, { data: g }] = await Promise.all([
      supabaseAdmin.from("klaviyo_connections").select("workspace_id").eq("workspace_id", data.workspaceId).maybeSingle(),
      supabaseAdmin.from("shopify_shops").select("shop_domain").eq("web_workspace_id", data.workspaceId).is("uninstalled_at", null).maybeSingle(),
      context.supabase.from("workspaces").select("owner_id").eq("id", data.workspaceId).maybeSingle(),
      supabaseAdmin.from("google_ads_connections").select("customer_id").eq("workspace_id", data.workspaceId).maybeSingle(),
    ]);
    const isOwner = w?.owner_id === context.userId;
    return { klaviyo: !!k, shopify: s?.shop_domain ?? null, googleAds: g ? (g.customer_id ? "ready" as const : "setup" as const) : null, isOwner, canManage: isOwner || me.role === "admin" || me.role === "owner" };
  });
