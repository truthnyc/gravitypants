// Server-only steps that move one reel video through Google Ads: upload -> processing -> saved asset.
// The asset row is the job: `state`, `attempts` and `run_after` say what happens next, so a retry resumes where it stopped.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { formatLabel } from "@/lib/channels/labels";
import { friendlyGoogleAdsError } from "./errors";
import { POLL_GIVE_UP_MS, formatCustomerId, pollDelayMs } from "./google-ads";
import { GoogleAdsError, createVideoAsset, decryptGoogleToken, googleAdsEnv, readVideoUpload, refreshGoogleAccess, startVideoUpload, uploadVideoBytes, uploadedBytes, type GoogleAdsAccess } from "./google-ads.server";

type Admin = SupabaseClient<Database>;
export type AssetRow = Database["public"]["Tables"]["google_ads_assets"]["Row"];
const MEDIA = "media";
const now = () => new Date().toISOString();

/** A fresh access token for the workspace's chosen ad account. A rejected sign-in marks the connection for reconnecting. */
export async function googleAdsAccess(admin: Admin, workspaceId: string): Promise<{ access: GoogleAdsAccess; customerName: string; channelId: string | null; currency: string | null }> {
  const env = googleAdsEnv();
  if (!env) throw new GoogleAdsError("configuration", { message: "Google Ads connection isn't set up yet." });
  const { data: c } = await admin.from("google_ads_connections").select("token_enc, customer_id, customer_name, login_customer_id, status, youtube_channel_id, currency").eq("workspace_id", workspaceId).maybeSingle();
  if (!c) throw new GoogleAdsError("connection", { code: "NOT_CONNECTED", message: "Google Ads isn't connected." });
  if (!c.customer_id) throw new GoogleAdsError("connection", { code: "NO_ACCOUNT", message: "No ad account is chosen." });
  try {
    const accessToken = await refreshGoogleAccess(await decryptGoogleToken(c.token_enc, env), env);
    return { access: { accessToken, customerId: c.customer_id, loginCustomerId: c.login_customer_id, env }, customerName: c.customer_name ?? formatCustomerId(c.customer_id), channelId: c.youtube_channel_id, currency: c.currency };
  } catch (e) {
    if (e instanceof GoogleAdsError && e.step === "refresh" && (e.info.code ?? "").toUpperCase() === "INVALID_GRANT") {
      // Access was removed at Google: end the connection and schedule the same deletion as a disconnect.
      const { disconnectWorkspace } = await import("./purge.server");
      await disconnectWorkspace(admin, workspaceId, "revoked").catch((err) => console.error("Google Ads revoked cleanup failed", err instanceof Error ? err.message : "Unknown error"));
      throw new GoogleAdsError("connection", { code: "NOT_CONNECTED", message: "Google Ads access was removed in the Google account." });
    }
    if (e instanceof GoogleAdsError && friendlyGoogleAdsError(e.info).reconnect) {
      await admin.from("google_ads_connections").update({ status: "needs_reconnect", updated_at: now() }).eq("workspace_id", workspaceId);
    }
    throw e;
  }
}

async function log(admin: Admin, row: AssetRow, action: string, success: boolean, response: Record<string, unknown>) {
  const { error } = await admin.from("google_ads_action_log").insert({ workspace_id: row.workspace_id, user_id: row.sent_by, action, asset_id: row.id, request: { customer_id: row.customer_id, file: row.file_name, title: row.title } as never, response: response as never, success });
  if (error) console.error("Google Ads action log failed", error.message);
}

async function fail(admin: Admin, row: AssetRow, e: unknown, action: string) {
  const info = e instanceof GoogleAdsError ? e.info : { message: "Something went wrong on our side." };
  if (!(e instanceof GoogleAdsError)) console.error(`Google Ads ${action} failed`, e instanceof Error ? e.message : "Unknown error");
  const f = friendlyGoogleAdsError(info);
  await admin.from("google_ads_assets").update({ state: "failed", error: f.message, error_details: f.details, updated_at: now() }).eq("id", row.id);
  await log(admin, row, action, false, { ...info });
  return { state: "failed" as const, error: f.message };
}

/** Uploads the file, resuming an interrupted session when Google still has it. Ends in `processing` or `failed`. */
export async function uploadAsset(admin: Admin, row: AssetRow, access: GoogleAdsAccess): Promise<{ state: "processing" | "failed"; error?: string }> {
  try {
    const { data: signed } = await admin.storage.from(MEDIA).createSignedUrl(row.file_path, 900);
    if (!signed?.signedUrl) throw new GoogleAdsError("upload_read", { message: "The exported file is no longer saved." });
    let url = row.upload_url, offset = 0, chunk = 8 * 1024 * 1024;
    const got = url ? await uploadedBytes(access, url) : null;
    if (url && got !== null) offset = got;
    else {
      const started = await startVideoUpload(access, { title: row.title, bytes: row.bytes, channelId: row.youtube_channel_id });
      url = started.url; chunk = started.chunk;
      await admin.from("google_ads_assets").update({ upload_url: url, updated_at: now() }).eq("id", row.id);
    }
    const resource = await uploadVideoBytes(access, { url: url!, chunk, sourceUrl: signed.signedUrl, bytes: row.bytes, offset });
    await admin.from("google_ads_assets").update({ state: "processing", upload_resource: resource, upload_url: null, attempts: 0, run_after: new Date(Date.now() + pollDelayMs(0)).toISOString(), error: null, error_details: null, updated_at: now() }).eq("id", row.id);
    await log(admin, row, "upload_video", true, { upload: resource });
    return { state: "processing" };
  } catch (e) {
    return fail(admin, row, e, "upload_video");
  }
}

const DEAD = new Set(["FAILED", "REJECTED", "UNAVAILABLE", "DELETED", "REMOVED"]);

/** One processing check. When YouTube has finished, saves the asset and records the send exactly once. */
export async function advanceAsset(admin: Admin, row: AssetRow, access: GoogleAdsAccess, customerName: string): Promise<"processing" | "ready" | "failed"> {
  if (row.state !== "processing" || !row.upload_resource) return row.state === "ready" ? "ready" : row.state === "failed" ? "failed" : "processing";
  try {
    const up = await readVideoUpload(access, row.upload_resource);
    if (DEAD.has(up.state)) throw new GoogleAdsError("processing", { code: `VIDEO_${up.state}`, message: "YouTube could not process this video." });
    if (up.state !== "PROCESSED" || !up.videoId) {
      if (Date.now() - Date.parse(row.created_at) > POLL_GIVE_UP_MS) throw new GoogleAdsError("processing", { code: "VIDEO_TIMEOUT", message: "YouTube did not finish processing within a day." });
      await admin.from("google_ads_assets").update({ attempts: row.attempts + 1, run_after: new Date(Date.now() + pollDelayMs(row.attempts + 1)).toISOString(), updated_at: now() }).eq("id", row.id);
      return "processing";
    }
    const asset = await createVideoAsset(access, up.videoId);
    // Only the caller that flips processing -> ready records the send, so two checks at once never list it twice.
    const { data: done } = await admin.from("google_ads_assets").update({ state: "ready", youtube_video_id: up.videoId, asset_resource: asset, error: null, error_details: null, updated_at: now() }).eq("id", row.id).eq("state", "processing").select("id");
    if (done?.length) {
      await admin.from("reel_channel_sends").insert({ workspace_id: row.workspace_id, project_id: row.project_id, channel: "google_ads", target: `${customerName} · ${row.format ? formatLabel(row.format) : "Video"}`, file_name: row.file_name, sent_by: row.sent_by });
      await log(admin, row, "create_asset", true, { asset, video_id: up.videoId });
    }
    return "ready";
  } catch (e) {
    // A busy or unreachable Google is retried later instead of failing the send.
    if (e instanceof GoogleAdsError && (e.info.status === 429 || (e.info.status ?? 0) >= 500 || e.info.status === undefined && e.step !== "processing")) {
      await admin.from("google_ads_assets").update({ attempts: row.attempts + 1, run_after: new Date(Date.now() + pollDelayMs(row.attempts + 1)).toISOString(), updated_at: now() }).eq("id", row.id);
      return "processing";
    }
    return (await fail(admin, row, e, "create_asset")).state;
  }
}

/** Checks due processing videos for the given rows, sharing one access token per workspace. */
export async function advanceDue(admin: Admin, rows: AssetRow[]) {
  const byWs = new Map<string, AssetRow[]>();
  for (const r of rows) if (r.state === "processing" && Date.parse(r.run_after) <= Date.now()) byWs.set(r.workspace_id, [...(byWs.get(r.workspace_id) ?? []), r]);
  let ran = 0;
  for (const [ws, list] of byWs) {
    const a = await googleAdsAccess(admin, ws).catch(() => null);
    if (!a) continue; // disconnected or needs reconnecting: rows wait until the brand reconnects
    for (const r of list) { await advanceAsset(admin, r, a.access, a.customerName); ran += 1; }
  }
  return ran;
}

/** Background pass so a video finishes even when nobody has the reel open. */
export async function runGoogleAdsWorker(admin: Admin, limit = 5) {
  const { data } = await admin.from("google_ads_assets").select("*").eq("state", "processing").lte("run_after", now()).order("run_after").limit(limit);
  return data?.length ? advanceDue(admin, data) : 0;
}
