import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { META_FIELDS, dateInZone, endOfDayInZone, budgetProblem, resolveBudget, fromMinorUnits, toMinorUnits, type PublishAd, type PublishPayload } from "./publish";
import { friendlyMetaError } from "./errors";
import { resolvedIds } from "./reporting";

/* eslint-disable @typescript-eslint/no-explicit-any */
const base = z.object({ workspaceId: z.string().uuid() });
const metaId = z.string().regex(/^\d{1,30}$/);
const level = z.enum(["campaign", "adset", "ad"]);
const reelKey = z.string().regex(/^(own|dir|site):[0-9a-f-]{36}$/);
const adCopy = z.object({ message: z.string().trim().min(1).max(2000), headline: z.string().trim().min(1).max(255), cta: z.enum(["SHOP_NOW", "LEARN_MORE", "SIGN_UP"]), link: z.string().url().max(1000).refine((u) => u.startsWith("https://"), "Use an https address") });
type Fail = { ok: false; error: string; details?: string | null; reconnect?: boolean };

async function setup(context: any, workspaceId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  const [{ data: member }, { data: isAdmin }, { data: ws }] = await Promise.all([
    context.supabase.rpc("is_workspace_member", { _ws: workspaceId }),
    context.supabase.rpc("is_workspace_admin", { _ws: workspaceId }),
    db.from("workspaces").select("owner_id").eq("id", workspaceId).maybeSingle(),
  ]);
  if (!member) throw new Error("You don't have access to this workspace.");
  const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
  await requireTeamChannels(context.supabase, workspaceId);
  const { context: metaContext } = await import("./sync.server");
  const c = await metaContext(db, workspaceId);
  const { data: conn } = await db.from("meta_connections").select("max_daily_budget, ad_account_currency").eq("workspace_id", workspaceId).maybeSingle();
  return { db, c, isOwner: ws?.owner_id === context.userId, canManage: !!isAdmin, max: conn?.max_daily_budget == null ? null : Number(conn.max_daily_budget), currency: (conn?.ad_account_currency as string) ?? "USD", timezone: (c?.timezone as string | null | undefined) ?? null };
}

async function own(db: any, ws: string, lvl: string, id: string) {
  return (await db.from("meta_objects").select("meta_id, parent_meta_id, name, reel_id, raw").eq("workspace_id", ws).eq("level", lvl).eq("meta_id", id).maybeSingle()).data as any;
}

async function metaFail(e: unknown, db: any, ws: string): Promise<Fail> {
  const { MetaApiError } = await import("./sync.server");
  if (e instanceof MetaApiError) {
    const f = friendlyMetaError(e.provider);
    if (f.reconnect) { const { markReconnect } = await import("./publish.server"); await markReconnect(db, ws); }
    return { ok: false, error: `${f.title}. ${f.message}`, details: f.details, reconnect: f.reconnect };
  }
  return { ok: false, error: "Meta didn't accept the change. Try again." };
}

/** Where an ad set's budget lives: on the campaign (campaign budget) when it has one, otherwise on the ad set. */
async function budgetOwner(ctx: any, adset: { id: string; campaignId: string }) {
  const { call } = await import("./sync.server");
  const [camp, set] = await Promise.all([call<any>(ctx, `/${adset.campaignId}`, "budget", { params: { fields: META_FIELDS.campaign } }), call<any>(ctx, `/${adset.id}`, "budget", { params: { fields: META_FIELDS.adset } })]);
  return resolveBudget(camp, set, { campaignId: adset.campaignId, adsetId: adset.id });
}

/** Live details for the action dialogs, read back from Meta. */
export const getMetaObjectDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ level, id: metaId }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await setup(context, data.workspaceId);
    const row = await own(s.db, data.workspaceId, data.level, data.id);
    if (!row || !s.c) return { ok: false as const, error: "That item isn't in your ad account." };
    try {
      const { refetchObject } = await import("./publish.server");
      const live = await refetchObject(s.db, data.workspaceId, s.c.ctx, data.level, data.id);
      let adsetId: string | null = data.level === "adset" ? data.id : data.level === "ad" ? row.parent_meta_id : null;
      let campaignId: string | null = data.level === "campaign" ? data.id : null;
      if (adsetId) campaignId = (await own(s.db, data.workspaceId, "adset", adsetId))?.parent_meta_id ?? null;
      // Campaign budget: the dialog edits the campaign's budget and its ad set's end date.
      if (data.level === "campaign") {
        const { data: child } = await s.db.from("meta_objects").select("meta_id").eq("workspace_id", data.workspaceId).eq("level", "adset").eq("parent_meta_id", data.id).order("synced_at", { ascending: false }).limit(1).maybeSingle();
        adsetId = (child?.meta_id as string | undefined) ?? null;
      }
      let budget = null as null | { level: "campaign" | "adset"; id: string; kind: "daily" | "lifetime"; amount: number };
      let endTime: string | null = null;
      let endDate = "";
      if (adsetId && campaignId) {
        const b = await budgetOwner(s.c.ctx, { id: adsetId, campaignId });
        budget = { level: b.level, id: b.id, kind: b.kind, amount: fromMinorUnits(b.minor, s.currency) };
        endTime = b.endTime;
        endDate = dateInZone(b.endTime, s.timezone);
      }
      let copy: PublishAd | null = null;
      if (data.level === "ad") {
        const { call } = await import("./sync.server");
        const creativeId = (live?.["creative"] as any)?.id ?? row.raw?.creative?.id;
        if (creativeId) {
          const cr = await call<any>(s.c.ctx, `/${creativeId}`, "details", { params: { fields: "object_story_spec" } }).catch(() => null);
          const v = cr?.object_story_spec?.video_data;
          if (v) {
            const link = String(v.call_to_action?.value?.link ?? "");
            let clean = link; try { const u = new URL(link); ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach((k) => u.searchParams.delete(k)); clean = u.toString(); } catch { /* keep */ }
            copy = { message: v.message ?? "", headline: v.title ?? "", cta: (["SHOP_NOW", "LEARN_MORE", "SIGN_UP"].includes(v.call_to_action?.type) ? v.call_to_action.type : "SHOP_NOW"), link: clean };
          }
        }
      }
      return {
        ok: true as const, level: data.level, id: data.id, name: row.name as string | null,
        status: (live?.["status"] as string | undefined) ?? null, effectiveStatus: (live?.["effective_status"] as string | undefined) ?? null,
        adsetId, campaignId, budget, endTime, endDate, timezone: s.timezone, copy, currency: s.currency, maxDailyBudget: s.max, isOwner: s.isOwner, canManage: s.canManage,
      };
    } catch (e) { return metaFail(e, s.db, data.workspaceId); }
  });

/** Pause (owner or admin) or resume (owner only) a campaign, ad set or ad. */
export const setMetaStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ level, id: metaId, status: z.enum(["PAUSED", "ACTIVE"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await setup(context, data.workspaceId);
    if (data.status === "ACTIVE" ? !s.isOwner : !s.canManage) return { ok: false as const, error: data.status === "ACTIVE" ? "Only the account owner can resume ads." : "Only account owners and admins can pause ads." };
    const row = await own(s.db, data.workspaceId, data.level, data.id);
    if (!row || !s.c) return { ok: false as const, error: "That item isn't in your ad account." };
    const { logged, refetchObject } = await import("./publish.server");
    try {
      await logged(s.db, data.workspaceId, context.userId, data.status === "ACTIVE" ? `resume_${data.level}` : `pause_${data.level}`, s.c.ctx, `/${data.id}`, "status", { method: "POST", params: { status: data.status } }, data.id,
        { field: "status", from: row.raw?.status ?? null, to: data.status, level: data.level, name: row.name });
      await refetchObject(s.db, data.workspaceId, s.c.ctx, data.level, data.id);
      return { ok: true as const };
    } catch (e) { return metaFail(e, s.db, data.workspaceId); }
  });

/** Owner only: changes the budget (on the campaign when it uses campaign budget) and/or the ad set end date. */
export const updateMetaBudget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ adsetId: metaId, budget: z.number().positive().max(10_000_000).optional(), endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await setup(context, data.workspaceId);
    if (!s.isOwner) return { ok: false as const, error: "Only the account owner can change budgets and end dates." };
    const set = await own(s.db, data.workspaceId, "adset", data.adsetId);
    if (!set?.parent_meta_id || !s.c) return { ok: false as const, error: "That ad set isn't in your ad account." };
    const { logged, refetchObject } = await import("./publish.server");
    try {
      const b = await budgetOwner(s.c.ctx, { id: data.adsetId, campaignId: set.parent_meta_id });
      if (data.budget != null) {
        if (b.kind === "daily") { const p = budgetProblem(data.budget, s.max); if (p) return { ok: false as const, error: p }; }
        const field = b.kind === "daily" ? "daily_budget" : "lifetime_budget";
        await logged(s.db, data.workspaceId, context.userId, `budget_${b.level}`, s.c.ctx, `/${b.id}`, "budget", { method: "POST", params: { [field]: String(toMinorUnits(data.budget, s.currency)) } }, b.id,
          { field: b.kind === "daily" ? "daily budget" : "lifetime budget", from: `${fromMinorUnits(b.minor, s.currency)} ${s.currency}`, to: `${data.budget} ${s.currency}`, level: b.level, name: null });
        await refetchObject(s.db, data.workspaceId, s.c.ctx, b.level, b.id);
      }
      if (data.endDate !== undefined) {
        const to = data.endDate ? endOfDayInZone(data.endDate, s.timezone) : "0";
        await logged(s.db, data.workspaceId, context.userId, "end_date_adset", s.c.ctx, `/${data.adsetId}`, "end_time", { method: "POST", params: { end_time: to } }, data.adsetId,
          { field: "end date", from: dateInZone(b.endTime, s.timezone) || "none", to: data.endDate ?? "none", level: "adset", name: set.name });
        await refetchObject(s.db, data.workspaceId, s.c.ctx, "adset", data.adsetId);
      }
      return { ok: true as const };
    } catch (e) { return metaFail(e, s.db, data.workspaceId); }
  });

async function adContext(s: Awaited<ReturnType<typeof setup>>, ws: string, adId: string) {
  const ad = await own(s.db, ws, "ad", adId);
  if (!ad) return null;
  const set = await own(s.db, ws, "adset", ad.parent_meta_id);
  const camp = set ? await own(s.db, ws, "campaign", set.parent_meta_id) : null;
  return { ad, where: { kind: "existing" as const, adsetId: ad.parent_meta_id as string, campaignId: (set?.parent_meta_id as string) ?? "", campaignName: (camp?.name as string) ?? "campaign" } };
}

/** Owner/admin: replace an ad's video with another exported reel, or add it as a new ad in the same ad set. */
export const swapMetaVideo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ adId: metaId, key: reelKey, title: z.string().max(200), mode: z.enum(["swap", "new_ad"]), ad: adCopy }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await setup(context, data.workspaceId);
    if (!s.canManage) return { ok: false as const, error: "Only account owners and admins can swap videos." };
    const a = await adContext(s, data.workspaceId, data.adId);
    if (!a) return { ok: false as const, error: "That ad isn't in your ad account." };
    const { reelPlaceholderGuard } = await import("./placeholder-guard.server");
    const textCheck = await reelPlaceholderGuard(s.db, data.workspaceId, data.key);
    if (textCheck.blocked) return { ok: false as const, error: textCheck.error ?? "Replace the placeholder text first." };
    const { reelVideoUrl } = await import("./publish.server");
    if (!(await reelVideoUrl(s.db, data.workspaceId, data.key))) return { ok: false as const, error: "That reel has no exported MP4 yet." };
    const payload: PublishPayload = { key: data.key, reelId: data.key.split(":")[1]!, title: data.title || "Reel", userId: context.userId, where: a.where, ad: data.ad, step: "upload", mode: data.mode, ...(data.mode === "swap" ? { targetAdId: data.adId } : {}), error: null };
    const { data: job, error } = await s.db.from("meta_jobs").insert({ workspace_id: data.workspaceId, job_type: "publish", payload }).select("id").single();
    if (error) return { ok: false as const, error: "Couldn't start the swap." };
    return { ok: true as const, jobId: job.id as string };
  });

/** Owner/admin: new creative with the ad's current video and new copy, then point the ad at it. */
export const editMetaCopy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ adId: metaId, ad: adCopy }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await setup(context, data.workspaceId);
    if (!s.canManage) return { ok: false as const, error: "Only account owners and admins can edit ad copy." };
    const a = await adContext(s, data.workspaceId, data.adId);
    if (!a || !s.c) return { ok: false as const, error: "That ad isn't in your ad account." };
    const { call } = await import("./sync.server");
    try {
      const live = await call<any>(s.c.ctx, `/${data.adId}`, "copy", { params: { fields: "creative{object_story_spec}" } });
      const v = live?.creative?.object_story_spec?.video_data;
      if (!v?.video_id) return { ok: false as const, error: "This ad has no video Gravity Pants can reuse." };
      const reelId = (a.ad.reel_id as string | null) ?? "00000000-0000-0000-0000-000000000000";
      const payload: PublishPayload = { key: `own:${reelId}`, reelId, title: a.ad.name ?? "Reel", userId: context.userId, where: a.where, ad: data.ad, step: "creative", mode: "copy", targetAdId: data.adId, videoId: v.video_id, ...(v.image_url ? { imageUrl: v.image_url } : {}), error: null } as PublishPayload;
      const { data: job, error } = await s.db.from("meta_jobs").insert({ workspace_id: data.workspaceId, job_type: "publish", payload }).select("id").single();
      if (error) return { ok: false as const, error: "Couldn't start the change." };
      return { ok: true as const, jobId: job.id as string };
    } catch (e) { return metaFail(e, s.db, data.workspaceId); }
  });

/** Progress of a swap/copy job. */
export const getMetaJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ jobId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const { data: job } = await context.supabase.from("meta_jobs").select("status, payload").eq("id", data.jobId).eq("workspace_id", data.workspaceId).maybeSingle();
    if (!job) return null;
    const p = job.payload as unknown as PublishPayload;
    return { status: job.status as string, step: p.step, error: p.error ?? null };
  });

export type MetaActivity = { id: string; at: string; who: string; action: string; target: string; metaId: string | null; from: string | null; to: string | null; success: boolean; resolved: boolean; error: string | null };

/** Activity, 20 per page: names instead of "Team member", Meta IDs only for the tooltip, and failures later fixed by a success marked resolved. */
export const getMetaActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ page: z.number().int().min(0).max(50).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<{ rows: MetaActivity[]; total: number; pageSize: number }> => {
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const PAGE = 20;
    // RLS: only members of the workspace can read its log.
    const { data: rows } = await context.supabase.from("meta_action_log").select("id, created_at, user_id, action, meta_object_id, request, response, success").eq("workspace_id", data.workspaceId).order("created_at", { ascending: false }).limit(1000);
    const list = (rows ?? []) as any[];
    const resolved = resolvedIds(list.map((r) => ({ id: r.id, at: r.created_at, action: r.action, objectId: r.meta_object_id, success: !!r.success })));
    const start = (data.page ?? 0) * PAGE;
    const pageRows = list.slice(start, start + PAGE);
    const ids = [...new Set(pageRows.map((r) => r.user_id).filter(Boolean))] as string[];
    const objIds = [...new Set(pageRows.map((r) => r.meta_object_id).filter(Boolean))] as string[];
    const [{ data: people }, { data: objs }] = await Promise.all([
      ids.length ? context.supabase.from("profiles").select("id, display_name").in("id", ids) : Promise.resolve({ data: [] as any[] }),
      objIds.length ? context.supabase.from("meta_objects").select("meta_id, level, name").eq("workspace_id", data.workspaceId).in("meta_id", objIds) : Promise.resolve({ data: [] as any[] }),
    ]);
    const names = new Map<string, string>(((people ?? []) as any[]).filter((p) => p.display_name?.trim()).map((p) => [p.id, p.display_name.trim()]));
    const missing = ids.filter((id) => !names.has(id));
    if (missing.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await Promise.all(missing.map(async (id) => {
        const { data: u } = await supabaseAdmin.auth.admin.getUserById(id);
        const md = (u?.user?.user_metadata ?? {}) as Record<string, string | undefined>;
        const n = md["full_name"] || md["name"] || u?.user?.email;
        if (n) names.set(id, n);
      }));
    }
    const objName = new Map(((objs ?? []) as any[]).map((o) => [o.meta_id, o.name ? `${o.name}` : null]));
    const LEVEL: Record<string, string> = { campaign: "campaign", adset: "ad set", ad: "ad", creative: "creative", video: "video" };
    const levelOf = new Map(((objs ?? []) as any[]).map((o) => [o.meta_id, LEVEL[o.level] ?? "item"]));
    return {
      total: list.length, pageSize: PAGE,
      rows: pageRows.map((r) => {
        const ch = r.request?.change;
        const err = r.success ? null : friendlyMetaError(r.response?.error ?? {});
        const id = r.meta_object_id as string | null;
        return {
          id: r.id, at: r.created_at, who: r.user_id ? (names.get(r.user_id) ?? "Someone on your team") : "Gravity Pants",
          action: String(r.action).replace(/_(campaign|adset|ad)$/, "").replace(/_/g, " "),
          target: ch?.name || (id ? objName.get(id) : null) || (id ? `this ${levelOf.get(id) ?? "Meta item"}` : "Meta"), metaId: id,
          from: ch ? String(ch.from ?? "—") : null, to: ch ? String(ch.to ?? "—") : null,
          success: !!r.success, resolved: resolved.has(r.id), error: err ? `${err.title}. ${err.message}` : null,
        };
      }),
    };
  });
