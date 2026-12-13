import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { budgetProblem, fromMinorUnits, pickVideoFile, statusReason, type PublishPayload } from "./publish";


/* eslint-disable @typescript-eslint/no-explicit-any */
const base = z.object({ workspaceId: z.string().uuid() });
const reelKey = z.string().regex(/^(own|dir|site):[0-9a-f-]{36}$/);
const metaId = z.string().regex(/^\d{1,30}$/);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

async function roles(sb: any, admin: any, workspaceId: string, userId: string) {
  const [{ data: member }, { data: isAdmin }, { data: ws }] = await Promise.all([
    sb.rpc("is_workspace_member", { _ws: workspaceId }),
    sb.rpc("is_workspace_admin", { _ws: workspaceId }),
    admin.from("workspaces").select("owner_id").eq("id", workspaceId).maybeSingle(),
  ]);
  if (!member) throw new Error("You don't have access to this workspace.");
  const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
  await requireTeamChannels(sb, workspaceId);
  return { canPublish: !!isAdmin, isOwner: ws?.owner_id === userId };
}

/** Everything the reel page needs for Publish to Meta: eligibility, choices, this reel's ads and its latest job. */
export const getReelMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ key: reelKey }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await roles(context.supabase, supabaseAdmin, data.workspaceId, context.userId);
    const { data: conn } = await supabaseAdmin.from("meta_connections").select("ad_account_id, page_id, pixel_id, max_daily_budget, ad_account_currency").eq("workspace_id", data.workspaceId).maybeSingle();
    const reelId = data.key.split(":")[1]!;
    const { refreshReviewAds } = await import("./publish.server");
    await refreshReviewAds(supabaseAdmin, data.workspaceId, 5).catch(() => undefined);
    const [{ data: objects }, { data: jobs }, { data: shop }] = await Promise.all([
      context.supabase.from("meta_objects").select("level, meta_id, parent_meta_id, name, status, effective_status, daily_budget_cents, end_time, raw, reel_id").eq("workspace_id", data.workspaceId).in("level", ["campaign", "adset", "ad", "creative"]).not("effective_status", "in", '("DELETED","ARCHIVED")').limit(3000),
      context.supabase.from("meta_jobs").select("id, status, payload, updated_at").eq("workspace_id", data.workspaceId).eq("job_type", "publish").eq("payload->>reelId", reelId).order("created_at", { ascending: false }).limit(1),
      supabaseAdmin.from("shopify_shops").select("shop_domain").eq("web_workspace_id", data.workspaceId).is("uninstalled_at", null).maybeSingle(),
    ]);
    const objs = (objects ?? []) as any[];
    const by = (level: string, id: string | null | undefined) => objs.find((o) => o.level === level && o.meta_id === id);
    const currency = conn?.ad_account_currency ?? "USD";
    const adsets = objs.filter((o) => o.level === "adset" && ["ACTIVE", "PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"].includes(o.effective_status ?? o.status ?? ""))
      .map((o) => ({ id: o.meta_id, name: o.name ?? o.meta_id, campaignId: o.parent_meta_id, campaignName: by("campaign", o.parent_meta_id)?.name ?? "Campaign" }));
    const ads = objs.filter((o) => o.level === "ad" && o.reel_id === reelId).map((o) => {
      const set = by("adset", o.parent_meta_id); const camp = by("campaign", set?.parent_meta_id);
      const budget = camp?.daily_budget_cents ?? set?.daily_budget_cents ?? null;
      return {
        id: o.meta_id, name: o.name, effectiveStatus: o.effective_status as string | null, reason: statusReason(o.raw),
        creativeId: (o.raw?.creative?.id as string | undefined) ?? null,
        adsetPaused: (set?.status ?? "PAUSED") === "PAUSED", campaignPaused: (camp?.status ?? "PAUSED") === "PAUSED",
        dailyBudget: budget == null ? null : fromMinorUnits(Number(budget), currency),
        startTime: (set?.raw?.start_time as string | undefined) ?? null, endTime: (set?.end_time ?? set?.raw?.end_time ?? null) as string | null,
      };
    });
    // Video choices (own ads list every MP4 of the newest export) and the reel page's placeholder-text check.
    const [kind, rid] = data.key.split(":") as [string, string];
    const { ownExportMp4s } = await import("./publish.server");
    const ex = kind === "own" ? await ownExportMp4s(supabaseAdmin, data.workspaceId, rid) : null;
    const { reelPlaceholderGuard } = await import("./placeholder-guard.server");
    const textCheck = await reelPlaceholderGuard(supabaseAdmin, data.workspaceId, data.key);
    const placeholders = [...new Set(textCheck.issues.map((issue) => issue.photo))];
    const job = jobs?.[0] ? { id: jobs[0].id as string, status: jobs[0].status as string, payload: jobs[0].payload as unknown as PublishPayload } : null;
    return {
      ...r,
      ready: !!conn?.ad_account_id && !!conn?.page_id,
      connected: !!conn,
      hasPixel: !!conn?.pixel_id,
      maxDailyBudget: conn?.max_daily_budget == null ? null : Number(conn.max_daily_budget),
      currency,
      shopUrl: shop?.shop_domain ? `https://${shop.shop_domain}` : null,
      adsets, ads, job,
      videos: ex?.names ?? [], exportedAt: ex?.exportedAt ?? null, defaultVideo: ex ? pickVideoFile(ex.names) : null,
      placeholders, placeholderIssues: textCheck.issues, editId: textCheck.editId,
    };
  });

const where = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("existing"), adsetId: metaId }),
  z.object({ kind: z.literal("new"), name: z.string().trim().min(1).max(200), countries: z.array(z.string().regex(/^[A-Z]{2}$/)).min(1).max(50), dailyBudget: z.number().positive().max(100000), startDate: day, endDate: day.nullable() }),
]);
const ad = z.object({ message: z.string().trim().min(1).max(2000), headline: z.string().trim().min(1).max(255), cta: z.enum(["SHOP_NOW", "LEARN_MORE", "SIGN_UP"]), link: z.string().url().max(1000).refine((u) => u.startsWith("https://"), "Use an https address") });

export const startPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ key: reelKey, title: z.string().max(200), where, ad, videoFile: z.string().regex(/^[\w .()-]+\.mp4$/i).max(200).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await roles(context.supabase, supabaseAdmin, data.workspaceId, context.userId);
    if (!r.canPublish) return { ok: false as const, error: "Only account owners and admins can publish." };
    const { data: conn } = await supabaseAdmin.from("meta_connections").select("ad_account_id, page_id, pixel_id, max_daily_budget").eq("workspace_id", data.workspaceId).maybeSingle();
    if (!conn?.ad_account_id || !conn.page_id) return { ok: false as const, error: "Choose an ad account and Page on Channels first." };
    const { reelPlaceholderGuard } = await import("./placeholder-guard.server");
    const textCheck = await reelPlaceholderGuard(supabaseAdmin, data.workspaceId, data.key);
    if (textCheck.blocked) return { ok: false as const, error: textCheck.error ?? "Replace the placeholder text first." };
    const reelId = data.key.split(":")[1]!;
    let w: PublishPayload["where"];
    if (data.where.kind === "existing") {
      const { data: set } = await supabaseAdmin.from("meta_objects").select("parent_meta_id").eq("workspace_id", data.workspaceId).eq("level", "adset").eq("meta_id", data.where.adsetId).maybeSingle();
      if (!set?.parent_meta_id) return { ok: false as const, error: "That ad set isn't in your ad account." };
      const { data: camp } = await supabaseAdmin.from("meta_objects").select("name").eq("workspace_id", data.workspaceId).eq("level", "campaign").eq("meta_id", set.parent_meta_id).maybeSingle();
      w = { kind: "existing", adsetId: data.where.adsetId, campaignId: set.parent_meta_id, campaignName: camp?.name ?? "campaign" };
    } else {
      if (!conn.pixel_id) return { ok: false as const, error: "A new sales campaign needs a pixel. Choose one on Channels." };
      const problem = budgetProblem(data.where.dailyBudget, conn.max_daily_budget == null ? null : Number(conn.max_daily_budget));
      if (problem) return { ok: false as const, error: problem };
      if (data.where.endDate && data.where.endDate < data.where.startDate) return { ok: false as const, error: "The end date must be after the start date." };
      w = data.where;
    }
    const { reelVideoUrl } = await import("./publish.server");
    if (!(await reelVideoUrl(supabaseAdmin, data.workspaceId, data.key, data.videoFile))) return { ok: false as const, error: "Export this reel as an MP4 first." };
    const payload: PublishPayload = { key: data.key, reelId, title: data.title || "Reel", userId: context.userId, where: w, ad: data.ad, step: "upload", error: null, ...(data.videoFile ? { videoFile: data.videoFile } : {}) };
    const { data: job, error } = await supabaseAdmin.from("meta_jobs").insert({ workspace_id: data.workspaceId, job_type: "publish", payload: payload as never }).select("id").single();
    if (error) throw new Error("Couldn't start publishing.");
    return { ok: true as const, jobId: job.id };
  });

async function ownJob(admin: any, workspaceId: string, jobId: string) {
  const { data } = await admin.from("meta_jobs").select("id, status, payload").eq("id", jobId).eq("workspace_id", workspaceId).eq("job_type", "publish").maybeSingle();
  return data as { id: string; status: string; payload: PublishPayload } | null;
}

export const confirmPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ jobId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await roles(context.supabase, supabaseAdmin, data.workspaceId, context.userId);
    if (!r.canPublish) return { ok: false as const, error: "Only account owners and admins can publish." };
    const job = await ownJob(supabaseAdmin, data.workspaceId, data.jobId);
    if (!job || job.status !== "done" || job.payload.step !== "review") return { ok: false as const, error: "This draft isn't ready to create yet." };
    const { reelPlaceholderGuard } = await import("./placeholder-guard.server");
    const textCheck = await reelPlaceholderGuard(supabaseAdmin, data.workspaceId, job.payload.key);
    if (textCheck.blocked) return { ok: false as const, error: textCheck.error ?? "Replace the placeholder text first." };
    await supabaseAdmin.from("meta_jobs").update({ status: "queued", attempts: 0, run_after: new Date().toISOString(), payload: { ...job.payload, confirmed: true } as never }).eq("id", job.id);
    return { ok: true as const };
  });

export const retryPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ jobId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await roles(context.supabase, supabaseAdmin, data.workspaceId, context.userId);
    if (!r.canPublish) return { ok: false as const, error: "Only account owners and admins can publish." };
    const job = await ownJob(supabaseAdmin, data.workspaceId, data.jobId);
    if (!job || job.status !== "failed") return { ok: false as const, error: "Nothing to retry." };
    const { reelPlaceholderGuard } = await import("./placeholder-guard.server");
    const textCheck = await reelPlaceholderGuard(supabaseAdmin, data.workspaceId, job.payload.key);
    if (textCheck.blocked) return { ok: false as const, error: textCheck.error ?? "Replace the placeholder text first." };
    // A processing timeout restarts its 20-minute window.
    const payload = { ...job.payload, error: null, ...(job.payload.step === "processing" ? { videoStartedAt: new Date().toISOString() } : {}) };
    await supabaseAdmin.from("meta_jobs").update({ status: "queued", attempts: 0, run_after: new Date().toISOString(), payload: payload as never, last_error: null }).eq("id", job.id);
    return { ok: true as const };
  });

export const getCreativePreviews = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ creativeId: metaId }).parse(d))
  .handler(async ({ data, context }) => {
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const { data: own } = await context.supabase.from("meta_objects").select("meta_id").eq("workspace_id", data.workspaceId).eq("level", "creative").eq("meta_id", data.creativeId).maybeSingle();
    if (!own) return { reels: null, feed: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { context: metaContext } = await import("./sync.server");
    const { creativePreviews } = await import("./publish.server");
    const c = await metaContext(supabaseAdmin, data.workspaceId);
    if (!c) return { reels: null, feed: null };
    const { previewSrc } = await import("./publish");
    const p = await creativePreviews(c.ctx, data.creativeId);
    return { reels: previewSrc(p.reels ?? undefined), feed: previewSrc(p.feed ?? undefined) };
  });

/** Owner-only: turns the ad, and its paused ad set and campaign, on. */
export const goLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => base.extend({ adId: metaId }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await roles(context.supabase, supabaseAdmin, data.workspaceId, context.userId);
    if (!r.isOwner) return { ok: false as const, error: "Only the account owner can make ads live." };
    const db = supabaseAdmin as any;
    const get = async (level: string, id: string | null) => id ? (await db.from("meta_objects").select("meta_id, parent_meta_id, status, daily_budget_cents").eq("workspace_id", data.workspaceId).eq("level", level).eq("meta_id", id).maybeSingle()).data : null;
    const adRow = await get("ad", data.adId);
    if (!adRow) return { ok: false as const, error: "That ad isn't in your account." };
    const set = await get("adset", adRow.parent_meta_id);
    const camp = await get("campaign", set?.parent_meta_id ?? null);
    const { data: conn } = await db.from("meta_connections").select("max_daily_budget, ad_account_currency").eq("workspace_id", data.workspaceId).maybeSingle();
    const budget = camp?.daily_budget_cents ?? set?.daily_budget_cents;
    if (budget != null && conn?.max_daily_budget != null && fromMinorUnits(Number(budget), conn.ad_account_currency ?? "USD") > Number(conn.max_daily_budget)) {
      return { ok: false as const, error: "This campaign's daily budget is above your maximum. Lower it in Meta or raise the maximum on Channels." };
    }
    const { context: metaContext } = await import("./sync.server");
    const { logged } = await import("./publish.server");
    const c = await metaContext(db, data.workspaceId);
    if (!c) return { ok: false as const, error: "Choose an ad account on Channels first." };
    try {
      for (const [level, row] of [["campaign", camp], ["adset", set], ["ad", adRow]] as const) {
        if (!row || row.status === "ACTIVE") continue;
        await logged(db, data.workspaceId, context.userId, `go_live_${level}`, c.ctx, `/${row.meta_id}`, "go_live", { method: "POST", params: { status: "ACTIVE" } }, row.meta_id);
        await db.from("meta_objects").update({ status: "ACTIVE", effective_status: level === "ad" ? "IN_PROCESS" : "ACTIVE", synced_at: new Date(0).toISOString() }).eq("workspace_id", data.workspaceId).eq("level", level).eq("meta_id", row.meta_id);
      }
    } catch (e) {
      const { MetaApiError } = await import("./sync.server");
      if (e instanceof MetaApiError) return { ok: false as const, error: [e.provider.error_user_title, e.provider.error_user_msg || e.provider.message].filter(Boolean).join(": ") };
      return { ok: false as const, error: "Meta didn't accept the change. Try again." };
    }
    return { ok: true as const };
  });
