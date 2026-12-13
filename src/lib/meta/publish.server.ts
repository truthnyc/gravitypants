// Server-only Publish to Meta: resumable steps run by the meta_jobs worker. Everything is created PAUSED.
import { call, context, MetaApiError, MetaThrottled, type Ctx } from "./sync.server";
import { reelPlaceholderGuard } from "./placeholder-guard.server";
import { friendlyMetaError } from "./errors";
import { META_FIELDS, pickVideoFile, toMinorUnits, withUtm, type PublishPayload, type PublishStep } from "./publish";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = any;
const VIDEO_TIMEOUT_MS = 20 * 60_000;

/** Signed (1 hour) address of the reel's newest MP4, checked against the workspace. */
/** MP4 names in an own ad's newest export that has any MP4. */
export async function ownExportMp4s(db: Db, workspaceId: string, id: string): Promise<{ root: string; names: string[]; exportedAt: string | null } | null> {
  const root = `${workspaceId}/exports/${id}`;
  const { data: stamps } = await db.storage.from("media").list(root, { limit: 100 });
  for (const s of ((stamps ?? []) as any[]).filter((x) => !x.id).map((x) => x.name).sort().reverse()) {
    const { data: files } = await db.storage.from("media").list(`${root}/${s}`, { limit: 100 });
    const mp4 = ((files ?? []) as any[]).filter((f) => f.id && /\.mp4$/i.test(f.name));
    if (mp4.length) return { root: `${root}/${s}`, names: mp4.map((f) => f.name as string), exportedAt: (mp4[0].created_at as string | undefined) ?? null };
  }
  return null;
}

/** Signed link to the reel's MP4; own ads use the chosen file when it is in the newest export, otherwise 4:5 → 9:16 → 1:1. */
export async function reelVideoUrl(db: Db, workspaceId: string, key: string, fileName?: string): Promise<string | null> {
  const [kind, id] = key.split(":") as ["own" | "dir" | "site", string];
  if (kind === "own") {
    const { data: p } = await db.from("projects").select("workspace_id, deleted_at").eq("id", id).maybeSingle();
    if (!p || p.deleted_at || p.workspace_id !== workspaceId) return null;
    const ex = await ownExportMp4s(db, workspaceId, id);
    if (!ex) return null;
    const name = fileName && ex.names.includes(fileName) ? fileName : pickVideoFile(ex.names);
    return name ? (await db.storage.from("media").createSignedUrl(`${ex.root}/${name}`, 3600)).data?.signedUrl ?? null : null;
  }
  const { data: r } = kind === "dir"
    ? await db.from("directory_reels").select("brand_id, video_url").eq("id", id).eq("status", "live").maybeSingle()
    : await db.from("site_reels").select("brand_id, video_url").eq("id", id).eq("published", true).maybeSingle();
  if (!r?.brand_id || !r.video_url) return null;
  const { data: brand } = await db.from("directory_brands").select("workspace_id").eq("id", r.brand_id).maybeSingle();
  if (brand?.workspace_id !== workspaceId) return null;
  const { storageRef } = await import("@/lib/stillframe/brand-home.functions");
  const ref = storageRef(r.video_url);
  if (!ref) return /^https:/.test(r.video_url) && /\.mp4(\?|$)/i.test(r.video_url) ? r.video_url : null;
  return (await db.storage.from(ref.bucket).createSignedUrl(ref.path, 3600)).data?.signedUrl ?? null;
}

/** Calls Meta and records the request (never the token) and response in meta_action_log. */
export async function logged<T>(db: Db, ws: string, userId: string | null, action: string, ctx: Ctx, path: string, step: string, init: { method?: "GET" | "POST"; params?: Record<string, string> }, objectId?: string, change?: { field: string; from: unknown; to: unknown; level?: string; name?: string | null }): Promise<T> {
  const request = { path, method: init.method ?? "GET", params: init.params ?? {}, ...(change ? { change } : {}) };
  try {
    const res = await call<T>(ctx, path, step, init);
    await db.from("meta_action_log").insert({ workspace_id: ws, user_id: userId, action, meta_object_id: objectId ?? (res as any)?.id ?? null, request, response: res as any, success: true });
    return res;
  } catch (e) {
    const response = e instanceof MetaApiError ? { error: e.provider, httpStatus: e.httpStatus } : { error: { message: e instanceof Error ? e.message : "Unknown error" } };
    await db.from("meta_action_log").insert({ workspace_id: ws, user_id: userId, action, meta_object_id: objectId ?? null, request, response, success: false });
    if (e instanceof MetaApiError && e.provider.code === 190) await markReconnect(db, ws);
    throw e;
  }
}

async function saveObject(db: Db, ws: string, reelId: string, level: string, metaId: string, parent: string | null, name: string, raw: Record<string, unknown>) {
  await db.from("meta_objects").upsert({ workspace_id: ws, reel_id: reelId, level, meta_id: metaId, parent_meta_id: parent, name, status: level === "video" || level === "creative" ? null : "PAUSED", effective_status: level === "video" || level === "creative" ? null : "PAUSED", daily_budget_cents: (raw["daily_budget"] as number | undefined) ?? null, end_time: (raw["end_time"] as string | undefined) ?? null, raw, synced_at: new Date().toISOString() }, { onConflict: "workspace_id,level,meta_id" });
}

export async function markReconnect(db: Db, ws: string) {
  await db.from("meta_connections").update({ status: "needs_reconnect" }).eq("workspace_id", ws);
}

/** Reads the object back from Meta and stores its current state. */
export async function refetchObject(db: Db, ws: string, ctx: Ctx, level: string, metaId: string) {
  const r = await call<Record<string, unknown>>(ctx, `/${metaId}`, "refetch", { params: { fields: level === "ad" ? "status,effective_status,ad_review_feedback,issues_info,creative{id}" : META_FIELDS[level === "campaign" ? "campaign" : "adset"] } }).catch(() => null);
  if (!r) return null;
  const { data: row } = await db.from("meta_objects").select("raw").eq("workspace_id", ws).eq("level", level).eq("meta_id", metaId).maybeSingle();
  await db.from("meta_objects").update({
    status: r["status"] ?? null, effective_status: r["effective_status"] ?? null,
    ...(level !== "ad" ? { daily_budget_cents: r["daily_budget"] == null ? null : Number(r["daily_budget"]), end_time: (level === "campaign" ? r["stop_time"] : r["end_time"]) ?? null } : {}),
    raw: { ...((row?.raw as object) ?? {}), ...r }, synced_at: new Date().toISOString(),
  }).eq("workspace_id", ws).eq("level", level).eq("meta_id", metaId);
  return r;
}

export type StepResult = { status: "queued" | "done" | "failed"; payload: PublishPayload; afterSeconds?: number; error?: string };

/** Runs the next publish step. Progress lives in the payload so a retry resumes where it failed. */
export async function runPublishStep(db: Db, ws: string, p: PublishPayload): Promise<StepResult> {
  const textCheck = await reelPlaceholderGuard(db, ws, p.key);
  if (textCheck.blocked) return fail(p, p.step, "Placeholder text", textCheck.error ?? "Replace the placeholder text first.");
  const c = await context(db, ws);
  if (!c) return { status: "failed", payload: { ...p, error: { step: p.step, title: "Meta isn't set up", message: "Choose an ad account on Channels." } }, error: "no ad account" };
  const { data: conn } = await db.from("meta_connections").select("page_id, instagram_id, pixel_id, ad_account_currency").eq("workspace_id", ws).maybeSingle();
  const act = c.account;
  const L = <T,>(action: string, path: string, step: string, init: { method?: "GET" | "POST"; params?: Record<string, string> }, id?: string) => logged<T>(db, ws, p.userId, action, c.ctx, path, step, init, id);
  const next = (patch: Partial<PublishPayload>, afterSeconds = 0): StepResult => ({ status: "queued", payload: { ...p, ...patch, error: null }, afterSeconds });
  const name = `${p.title} — Gravity Pants`.slice(0, 200);
  try {
    switch (p.step) {
      case "upload": {
        const fileUrl = await reelVideoUrl(db, ws, p.key, p.videoFile);
        if (!fileUrl) return fail(p, "upload", "No MP4 yet", "Export this reel as an MP4 first.");
        const r = await L<{ id: string }>("upload_video", `/${act}/advideos`, "upload", { method: "POST", params: { file_url: fileUrl, name } });
        await saveObject(db, ws, p.reelId, "video", r.id, null, name, { id: r.id });
        return next({ step: "processing", videoId: r.id, videoStartedAt: new Date().toISOString() }, 10);
      }
      case "processing": {
        const v = await call<{ status?: { video_status?: string } }>(c.ctx, `/${p.videoId}`, "processing", { params: { fields: "status" } });
        const st = v.status?.video_status;
        if (st === "error") return fail(p, "processing", "Meta couldn't process the video", "Try exporting the reel again, then retry.");
        if (st !== "ready") {
          if (Date.now() - Date.parse(p.videoStartedAt ?? "") > VIDEO_TIMEOUT_MS) return fail(p, "processing", "Video processing took too long", "Meta didn't finish processing within 20 minutes. Retry to check again.");
          return next({}, 10);
        }
        const pic = await call<{ picture?: string }>(c.ctx, `/${p.videoId}`, "processing", { params: { fields: "picture" } });
        return next({ step: "creative", ...(pic.picture ? { imageUrl: pic.picture } : {}) });
      }
      case "creative": {
        const campaignName = p.where.kind === "new" ? p.where.name : p.where.campaignName;
        const video_data: Record<string, unknown> = {
          video_id: p.videoId, message: p.ad.message, title: p.ad.headline,
          call_to_action: { type: p.ad.cta, value: { link: withUtm(p.ad.link, campaignName, p.reelId) } },
          ...(p.imageUrl ? { image_url: p.imageUrl } : {}),
        };
        const spec: Record<string, unknown> = { page_id: conn?.page_id, video_data, ...(conn?.instagram_id ? { instagram_user_id: conn.instagram_id } : {}) };
        const r = await L<{ id: string }>("create_creative", `/${act}/adcreatives`, "creative", { method: "POST", params: { name, object_story_spec: JSON.stringify(spec) } });
        await saveObject(db, ws, p.reelId, "creative", r.id, null, name, { id: r.id });
        if (p.mode === "swap" || p.mode === "copy") return next({ step: "swap", creativeId: r.id });
        if (p.mode === "new_ad") return next({ step: "ad", creativeId: r.id });
        // The draft creative exists: stop here until the brand presses "Create as paused".
        return { status: "done", payload: { ...p, step: "review", creativeId: r.id, error: null } };
      }
      case "review":
        if (!p.confirmed) return { status: "done", payload: p };
        return next({ step: p.where.kind === "new" ? "campaign" : "ad" });
      case "campaign": {
        if (p.where.kind !== "new") return next({ step: "ad" });
        const daily = toMinorUnits(p.where.dailyBudget, conn?.ad_account_currency ?? "USD");
        const params = { name: p.where.name, objective: "OUTCOME_SALES", special_ad_categories: "[]", status: "PAUSED", daily_budget: String(daily), bid_strategy: "LOWEST_COST_WITHOUT_CAP" };
        const r = await L<{ id: string }>("create_campaign", `/${act}/campaigns`, "campaign", { method: "POST", params });
        await saveObject(db, ws, p.reelId, "campaign", r.id, null, p.where.name, { ...params, daily_budget: daily, start_time: p.where.startDate });
        return next({ step: "adset", campaignId: r.id });
      }
      case "adset": {
        if (p.where.kind !== "new") return next({ step: "ad" });
        if (!conn?.pixel_id) return fail(p, "adset", "No pixel chosen", "Choose a pixel on Channels, then retry.");
        const params: Record<string, string> = {
          campaign_id: p.campaignId!, name: `${p.where.name} — ad set`, status: "PAUSED", billing_event: "IMPRESSIONS", optimization_goal: "OFFSITE_CONVERSIONS",
          promoted_object: JSON.stringify({ pixel_id: conn.pixel_id, custom_event_type: "PURCHASE" }),
          targeting: JSON.stringify({ geo_locations: { countries: p.where.countries }, targeting_automation: { advantage_audience: 1 } }),
          start_time: new Date(`${p.where.startDate}T00:00:00Z`).toISOString(),
          ...(p.where.endDate ? { end_time: new Date(`${p.where.endDate}T23:59:00Z`).toISOString() } : {}),
        };
        const r = await L<{ id: string }>("create_adset", `/${act}/adsets`, "adset", { method: "POST", params });
        await saveObject(db, ws, p.reelId, "adset", r.id, p.campaignId!, params["name"]!, { ...params, start_time: params["start_time"], end_time: params["end_time"] ?? null });
        return next({ step: "ad", adsetId: r.id });
      }
      case "ad": {
        const adsetId = p.where.kind === "existing" ? p.where.adsetId : p.adsetId!;
        const r = await L<{ id: string }>("create_ad", `/${act}/ads`, "ad", { method: "POST", params: { name, adset_id: adsetId, creative: JSON.stringify({ creative_id: p.creativeId }), status: "PAUSED" } });
        await saveObject(db, ws, p.reelId, "ad", r.id, adsetId, name, { creative: { id: p.creativeId } });
        return { status: "done", payload: { ...p, step: "done", adId: r.id, ...(p.where.kind === "existing" ? { adsetId, campaignId: p.where.campaignId } : {}), error: null } };
      }
      case "swap": {
        const r = await L<{ success?: boolean }>(p.mode === "copy" ? "edit_copy" : "swap_video", `/${p.targetAdId}`, "swap", { method: "POST", params: { creative: JSON.stringify({ creative_id: p.creativeId }) } }, p.targetAdId);
        void r;
        if (p.mode === "swap") await db.from("meta_objects").update({ reel_id: p.reelId }).eq("workspace_id", ws).eq("level", "ad").eq("meta_id", p.targetAdId);
        await refetchObject(db, ws, c.ctx, "ad", p.targetAdId!);
        return { status: "done", payload: { ...p, step: "done", adId: p.targetAdId!, error: null } };
      }
      default:
        return { status: "done", payload: p };
    }
  } catch (e) {
    if (e instanceof MetaThrottled) throw e;
    if (e instanceof MetaApiError) {
      const f = friendlyMetaError(e.provider);
      if (f.reconnect) await markReconnect(db, ws);
      return fail(p, p.step, f.title, f.message);
    }
    return fail(p, p.step, "Something went wrong", e instanceof Error ? e.message.slice(0, 300) : "Try again in a moment.");
  }
}

function fail(p: PublishPayload, step: PublishStep, title: string, message: string): StepResult {
  return { status: "failed", payload: { ...p, step, error: { step, title, message } }, error: `${step}: ${title}` };
}

export async function creativePreviews(ctx: Ctx, creativeId: string) {
  const one = (format: string) => call<{ data?: Array<{ body?: string }> }>(ctx, `/${creativeId}/previews`, "preview", { params: { ad_format: format } }).then((r) => r.data?.[0]?.body ?? null).catch(() => null);
  const [reels, feed] = await Promise.all([one("INSTAGRAM_REELS"), one("MOBILE_FEED_STANDARD")]);
  return { reels, feed };
}

/** Ads still in Meta review are re-checked at most every 15 minutes. */
export async function refreshReviewAds(db: Db, workspaceId?: string, limit = 10) {
  let q = db.from("meta_objects").select("workspace_id, meta_id, raw").eq("level", "ad").in("effective_status", ["IN_PROCESS", "PENDING_REVIEW"]).lt("synced_at", new Date(Date.now() - 15 * 60_000).toISOString()).limit(limit);
  if (workspaceId) q = q.eq("workspace_id", workspaceId);
  const { data } = await q;
  for (const ad of (data ?? []) as Array<{ workspace_id: string; meta_id: string; raw: Record<string, unknown> }>) {
    const c = await context(db, ad.workspace_id).catch(() => null);
    if (!c) continue;
    const r = await call<Record<string, unknown>>(c.ctx, `/${ad.meta_id}`, "ad_status", { params: { fields: "status,effective_status,ad_review_feedback,issues_info" } }).catch(() => null);
    await db.from("meta_objects").update({ ...(r ? { status: r["status"] ?? null, effective_status: r["effective_status"] ?? null, raw: { ...ad.raw, ...r } } : {}), synced_at: new Date().toISOString() }).eq("workspace_id", ad.workspace_id).eq("level", "ad").eq("meta_id", ad.meta_id);
  }
}
