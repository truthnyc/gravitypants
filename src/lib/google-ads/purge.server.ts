// Server-only: ending a Google Ads connection and deleting what is left 30 days later.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { purgeAfter, sendTargetWithoutAccount } from "./google-ads";
import { decryptGoogleToken, googleAdsEnv, revokeGoogleToken } from "./google-ads.server";

type Admin = SupabaseClient<Database>;

/**
 * Removes the saved sign-in and account details at once and schedules the rest for deletion.
 * `disconnect` also withdraws access at Google; `revoked` means Google already refused the sign-in.
 */
export async function disconnectWorkspace(admin: Admin, workspaceId: string, reason: "disconnect" | "revoked") {
  const { data: row } = await admin.from("google_ads_connections").select("token_enc, customer_id").eq("workspace_id", workspaceId).maybeSingle();
  if (!row) return false;
  if (reason === "disconnect") {
    const env = googleAdsEnv();
    // Withdrawing access at Google is best effort; removing our copy always happens.
    if (env) await decryptGoogleToken(row.token_enc, env).then(revokeGoogleToken).catch(() => null);
  }
  const { error } = await admin.from("google_ads_connections").delete().eq("workspace_id", workspaceId);
  if (error) throw new Error("Couldn't disconnect. Try again.");
  const at = new Date();
  const { error: e2 } = await admin.from("google_ads_purges").insert({ workspace_id: workspaceId, customer_id: row.customer_id, reason, disconnected_at: at.toISOString(), purge_after: purgeAfter(at).toISOString() });
  if (e2) console.error("Google Ads deletion could not be scheduled", e2.message);
  return true;
}

/** Deletes what a disconnected workspace still holds once its 30 days are up. Data made after a later reconnect is untouched. */
export async function runGooglePurges(admin: Admin, limit = 20) {
  const { data: due } = await admin.from("google_ads_purges").select("id, workspace_id, disconnected_at").is("done_at", null).lte("purge_after", new Date().toISOString()).order("purge_after").limit(limit);
  let done = 0;
  for (const p of due ?? []) {
    const ws = p.workspace_id, until = p.disconnected_at;
    const results = await Promise.all([
      admin.from("google_ads_campaigns").delete().eq("workspace_id", ws).lte("created_at", until),
      admin.from("google_ads_assets").delete().eq("workspace_id", ws).lte("created_at", until),
      admin.from("google_ads_action_log").delete().eq("workspace_id", ws).lte("created_at", until),
    ]);
    const failed = results.find((r) => r.error);
    if (failed?.error) { console.error("Google Ads deletion failed", failed.error.message); continue; }
    // The reel keeps its "sent" line, without the ad account's name.
    const { data: sends } = await admin.from("reel_channel_sends").select("id, target").eq("workspace_id", p.workspace_id).eq("channel", "google_ads").lte("sent_at", p.disconnected_at).limit(1000);
    for (const s of sends ?? []) {
      const target = sendTargetWithoutAccount(s.target);
      if (target !== s.target) await admin.from("reel_channel_sends").update({ target }).eq("id", s.id);
    }
    await admin.from("google_ads_purges").update({ done_at: new Date().toISOString() }).eq("id", p.id);
    done += 1;
  }
  return done;
}
