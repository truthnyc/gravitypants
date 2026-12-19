import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isAllowedOrigin } from "@/lib/meta/meta";
import { ownerOnly, ADMIN_ONLY } from "@/lib/meta/permissions";
import { fileInfo } from "@/lib/reels/reel-page";
import { GOOGLE_ADS_MAX_BYTES, canSendToGoogleAds, googleAdsAuthUrl, isCustomerId, videoTitle, youtubeChannelId, type GoogleAdsAccount } from "./google-ads";
import { roleIn } from "./role.server";

const ws = z.object({ workspaceId: z.string().uuid() });
const reel = ws.extend({ id: z.string().uuid() });
export const getGoogleAdsStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.parse(d))
  .handler(async ({ data, context }) => {
    const { isOwner, canManage } = await roleIn(context.supabase, data.workspaceId, context.userId);
    const { googleAdsEnv } = await import("./google-ads.server");
    const configured = googleAdsEnv() !== null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("google_ads_connections").select("google_email, accounts, customer_id, customer_name, currency, time_zone, status, connected_at, youtube_channel_id").eq("workspace_id", data.workspaceId).maybeSingle();
    if (!row) return { configured, connected: false as const, isOwner, canManage };
    return {
      configured, connected: true as const, isOwner, canManage,
      needsReconnect: row.status === "needs_reconnect",
      email: row.google_email, connectedAt: row.connected_at,
      accounts: row.accounts as unknown as GoogleAdsAccount[],
      channelId: row.youtube_channel_id,
      selected: row.customer_id ? { id: row.customer_id, name: row.customer_name, currency: row.currency, timeZone: row.time_zone } : null,
    };
  });

export const startGoogleAdsConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.extend({ origin: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { isOwner } = await roleIn(context.supabase, data.workspaceId, context.userId);
    if (!isOwner) return { ok: false as const, error: ownerOnly("connect Google Ads") };
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    if (!isAllowedOrigin(data.origin)) return { ok: false as const, error: "Connect Google Ads from gravitypants.com." };
    const { googleAdsEnv, signGoogleAdsState } = await import("./google-ads.server");
    const env = googleAdsEnv();
    if (!env) return { ok: false as const, error: "Google Ads connection isn't available yet." };
    const state = await signGoogleAdsState({ ws: data.workspaceId, uid: context.userId, origin: data.origin, exp: Date.now() + 10 * 60_000 }, env.secret);
    return { ok: true as const, url: googleAdsAuthUrl({ clientId: env.clientId, state }) };
  });

export const selectGoogleAdsAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.extend({ customerId: z.string().refine(isCustomerId) }).parse(d))
  .handler(async ({ data, context }) => {
    const { isOwner } = await roleIn(context.supabase, data.workspaceId, context.userId);
    if (!isOwner) return { ok: false as const, error: ownerOnly("choose the ad account") };
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("google_ads_connections").select("accounts").eq("workspace_id", data.workspaceId).maybeSingle();
    if (!row) return { ok: false as const, error: "Connect Google Ads first." };
    // Only accounts Google listed for this sign-in can be chosen.
    const acc = (row.accounts as unknown as GoogleAdsAccount[]).find((a) => a.id === data.customerId);
    if (!acc) return { ok: false as const, error: "That account isn't available to your Google sign-in. Reconnect Google Ads to refresh the list." };
    const { error } = await supabaseAdmin.from("google_ads_connections").update({ customer_id: acc.id, customer_name: acc.name, login_customer_id: acc.managerId ?? null, currency: acc.currency ?? null, time_zone: acc.timeZone ?? null, updated_at: new Date().toISOString() }).eq("workspace_id", data.workspaceId);
    if (error) throw new Error("Couldn't save your choice.");
    return { ok: true as const };
  });

export const disconnectGoogleAds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.parse(d))
  .handler(async ({ data, context }) => {
    const { isOwner } = await roleIn(context.supabase, data.workspaceId, context.userId);
    if (!isOwner) return { ok: false as const, error: ownerOnly("disconnect Google Ads") };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { disconnectWorkspace } = await import("./purge.server");
    await disconnectWorkspace(supabaseAdmin, data.workspaceId, "disconnect");
    return { ok: true as const };
  });

/** Where videos go: the brand's own YouTube channel, or (null) the channel Google manages for the ad account. */
export const selectGoogleAdsChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.extend({ channel: z.string().max(200).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { isOwner } = await roleIn(context.supabase, data.workspaceId, context.userId);
    if (!isOwner) return { ok: false as const, error: ownerOnly("choose the YouTube channel") };
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const channelId = data.channel === null ? null : youtubeChannelId(data.channel);
    if (data.channel !== null && !channelId) return { ok: false as const, error: "Paste the channel ID, which starts with UC. Find it in YouTube Studio under Settings, Channel, Advanced settings." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.from("google_ads_connections").update({ youtube_channel_id: channelId, updated_at: new Date().toISOString() }).eq("workspace_id", data.workspaceId).select("workspace_id");
    if (error) throw new Error("Couldn't save your choice.");
    if (!saved?.length) return { ok: false as const, error: "Connect Google Ads first." };
    return { ok: true as const, channelId };
  });

const ASSET_COLS = "id, file_path, file_name, format, title, state, youtube_video_id, error, error_details, created_at, updated_at, customer_id" as const;

/** Google Ads videos for one reel, newest first. Due processing checks run here, so the list moves on while the reel is open. */
export const getReelGoogleAds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reel.parse(d))
  .handler(async ({ data, context }) => {
    const { canManage } = await roleIn(context.supabase, data.workspaceId, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: conn } = await supabaseAdmin.from("google_ads_connections").select("customer_id, customer_name, status").eq("workspace_id", data.workspaceId).maybeSingle();
    const read = () => context.supabase.from("google_ads_assets").select(ASSET_COLS).eq("workspace_id", data.workspaceId).eq("project_id", data.id).order("created_at", { ascending: false }).limit(50);
    let { data: rows } = await read();
    const due = (rows ?? []).filter((r) => r.state === "processing").map((r) => r.id);
    if (due.length && conn?.status === "active") {
      const { advanceDue } = await import("./sync.server");
      const { data: full } = await supabaseAdmin.from("google_ads_assets").select("*").in("id", due).eq("workspace_id", data.workspaceId);
      if (await advanceDue(supabaseAdmin, full ?? []).catch(() => 0)) rows = (await read()).data;
    }
    return {
      connected: !!conn, needsReconnect: conn?.status === "needs_reconnect", account: conn?.customer_id ? conn.customer_name ?? conn.customer_id : null, canManage,
      assets: (rows ?? []).map((r) => ({ id: r.id, path: r.file_path, fileName: r.file_name, format: r.format, title: r.title, state: r.state, videoId: r.youtube_video_id, error: r.error, details: r.error_details, sentAt: r.created_at })),
    };
  });

/** Sends one exported MP4 of this reel to the brand's Google Ads account. A file already sent or on its way is never uploaded twice. */
export const sendToGoogleAds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reel.extend({ path: z.string().max(400) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; state: string } | { ok: false; error: string }> => {
    const { canManage } = await roleIn(context.supabase, data.workspaceId, context.userId);
    if (!canManage) return { ok: false, error: ADMIN_ONLY };
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    const prefix = `${data.workspaceId}/exports/${data.id}/`;
    if (!data.path.startsWith(prefix) || data.path.includes("..")) return { ok: false, error: "That file isn't part of this reel." };
    const fileName = data.path.split("/").pop() ?? "";
    const info = fileInfo(fileName);
    if (!canSendToGoogleAds(info)) return { ok: false, error: "Google Ads takes MP4 video in 9:16, 16:9, 1:1 or 4:5." };
    // Read as the signed-in person: confirms the reel and the file belong to their workspace.
    const [{ data: project }, { data: listed }] = await Promise.all([
      context.supabase.from("projects").select("id, name").eq("id", data.id).eq("workspace_id", data.workspaceId).maybeSingle(),
      context.supabase.storage.from("media").list(data.path.slice(0, data.path.lastIndexOf("/")), { limit: 100, search: fileName }),
    ]);
    const file = (listed ?? []).find((f) => f.name === fileName);
    const bytes = Number((file?.metadata as { size?: number } | null)?.size ?? 0);
    if (!project || !file || !bytes) return { ok: false, error: "That file couldn't be found. It may have passed the 30-day limit. Export the reel again." };
    if (bytes > GOOGLE_ADS_MAX_BYTES) return { ok: false, error: "This video is larger than Google Ads accepts (64 MB). Export it at Standard quality and send that." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { googleAdsAccess, uploadAsset } = await import("./sync.server");
    const { GoogleAdsError } = await import("./google-ads.server");
    const { friendlyGoogleAdsError } = await import("./errors");
    let access: Awaited<ReturnType<typeof googleAdsAccess>>;
    try {
      access = await googleAdsAccess(supabaseAdmin, data.workspaceId);
    } catch (e) {
      if (e instanceof GoogleAdsError && e.info.code === "NOT_CONNECTED") return { ok: false, error: "Connect Google Ads on Channels first." };
      if (e instanceof GoogleAdsError && e.info.code === "NO_ACCOUNT") return { ok: false, error: "Choose an ad account for Google Ads on Channels first." };
      return { ok: false, error: e instanceof GoogleAdsError ? friendlyGoogleAdsError(e.info).message : "Google Ads couldn't be reached. Try again." };
    }
    const key = { workspace_id: data.workspaceId, customer_id: access.access.customerId, file_path: data.path };
    const { data: existing } = await supabaseAdmin.from("google_ads_assets").select("*").match(key).maybeSingle();
    if (existing && (existing.state === "ready" || existing.state === "processing")) return { ok: true, state: existing.state };
    // A failed or interrupted send starts again; an unfinished upload session is resumed by uploadAsset.
    const fresh = { ...key, project_id: data.id, file_name: fileName, format: info.ratio, bytes, title: videoTitle(project.name || "Reel", info.ratio), state: "uploading", youtube_channel_id: access.channelId, sent_by: context.userId, error: null, error_details: null, upload_resource: null, attempts: 0, updated_at: new Date().toISOString(), ...(existing?.state === "failed" ? { upload_url: null } : {}) };
    const { data: row, error } = await supabaseAdmin.from("google_ads_assets").upsert(fresh, { onConflict: "workspace_id,customer_id,file_path" }).select("*").single();
    if (error || !row) throw new Error("Couldn't start the send. Try again.");
    const r = await uploadAsset(supabaseAdmin, row, access.access);
    return r.state === "failed" ? { ok: false, error: r.error ?? "Google Ads couldn't take this video." } : { ok: true, state: r.state };
  });
