import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireTeamChannels } from "@/lib/stillframe/channel-access.server";
import { encryptToken, decryptToken } from "@/lib/shopify/shopify.server";
import { clients, lists, request, encryptionKey, hashToken } from "./api.server";
import { assertReview, contentUrl, createReviewedDraft, draftHtml, draftInput, type DraftInput, type DraftReview, type DraftReceipt } from "./draft";

type DB = SupabaseClient<Database>;
async function authorize(db: DB, workspaceId: string, team: boolean, admin: boolean) {
  if (team) await requireTeamChannels(db, workspaceId);
  else {
    const { data, error } = await db.rpc("is_workspace_member", { _ws: workspaceId });
    if (error || data !== true) throw new Error("You don't have access to this workspace.");
  }
  const { data, error } = await db.rpc("is_workspace_admin", { _ws: workspaceId });
  if (admin && (error || data !== true)) throw new Error("Only workspace owners and admins can manage Campaign Monitor and create drafts.");
  return data === true && !error;
}
async function connection(workspaceId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("campaign_monitor_connections").select("api_key_enc,connected_at").eq("workspace_id", workspaceId).maybeSingle();
  if (error) throw new Error("Couldn't read your Campaign Monitor connection.");
  if (!data) throw new Error("Connect Campaign Monitor in Channels first.");
  try { return { key: await decryptToken(data.api_key_enc, encryptionKey()), at: data.connected_at }; }
  catch { throw new Error("Your saved Campaign Monitor key couldn't be read. Reconnect in Channels."); }
}
export async function channelStatus(db: DB, workspaceId: string) {
  const canManage = await authorize(db, workspaceId, false, false);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("campaign_monitor_connections").select("account_name").eq("workspace_id", workspaceId).maybeSingle();
  if (error) throw new Error("Couldn't check Campaign Monitor. Try again.");
  return { connected: !!data, accountName: data?.account_name ?? null, canManage };
}
export async function connectChannel(db: DB, userId: string, workspaceId: string, key: string) {
  await authorize(db, workspaceId, true, true);
  const available = await clients(key);
  if (!available.length) throw new Error("This key has no Campaign Monitor client accounts. Check its access.");
  const encrypted = await encryptToken(key, encryptionKey());
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("campaign_monitor_connections").upsert({ workspace_id: workspaceId, api_key_enc: encrypted,
    account_name: available.length === 1 ? available[0]!.name : `${available.length} client accounts`, connected_by: userId, connected_at: new Date().toISOString() });
  if (error) throw new Error("Campaign Monitor checked your key, but the connection couldn't be saved. Try again.");
  return { ok: true as const };
}
export async function disconnectChannel(db: DB, workspaceId: string) {
  await authorize(db, workspaceId, false, true);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("campaign_monitor_connections").delete().eq("workspace_id", workspaceId);
  if (error) throw new Error("Campaign Monitor couldn't be disconnected. Try again.");
  // Revoke any outstanding content links without deleting provider-side drafts.
  const { error: revoke } = await supabaseAdmin.from("campaign_monitor_drafts").update({ token_hash: null }).eq("workspace_id", workspaceId);
  if (revoke) throw new Error("Disconnected, but draft links couldn't be removed. Try disconnecting again.");
  return { ok: true as const };
}
export async function clientOptions(db: DB, workspaceId: string) {
  await authorize(db, workspaceId, true, true);
  return clients((await connection(workspaceId)).key);
}
export async function listOptions(db: DB, workspaceId: string, clientId: string) {
  await authorize(db, workspaceId, true, true);
  const c = await connection(workspaceId);
  if (!(await clients(c.key)).some((v) => v.id === clientId)) throw new Error("Choose an account from your connected Campaign Monitor account.");
  return lists(c.key, clientId);
}
export async function reviewDraft(db: DB, userId: string, input: DraftInput): Promise<DraftReview> {
  await authorize(db, input.workspaceId, true, true);
  const { data: project, error } = await db.from("projects").select("id").eq("id", input.projectId).eq("workspace_id", input.workspaceId).is("deleted_at", null).maybeSingle();
  if (error || !project) throw new Error("This reel isn't available in your workspace.");
  const c = await connection(input.workspaceId);
  const client = (await clients(c.key)).find((v) => v.id === input.clientId);
  if (!client) throw new Error("Choose an account from your connected Campaign Monitor account.");
  const list = (await lists(c.key, client.id)).find((v) => v.id === input.listId);
  if (!list) throw new Error("Choose an existing subscriber list for this account.");
  const path = `${input.workspaceId}/exports/${input.projectId}/${input.stamp}/${input.name}`;
  const { data: signed, error: fileError } = await db.storage.from("media").createSignedUrl(path, 900);
  if (fileError || !signed) throw new Error("This GIF isn't available. Export it again.");
  const expiresAt = new Date(Date.now() + 600000).toISOString();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: saved, error: saveError } = await supabaseAdmin.from("campaign_monitor_drafts").insert({ workspace_id: input.workspaceId, project_id: input.projectId,
    created_by: userId, file_name: input.name, client_id: client.id, client_name: client.name, list_id: list.id, list_name: list.name,
    input, html: draftHtml(input, signed.signedUrl), connection_at: c.at, expires_at: expiresAt }).select("id").single();
  if (saveError || !saved) throw new Error("Couldn't save your review. No draft was created.");
  return { id: saved.id, input, clientName: client.name, listName: list.name, imageUrl: signed.signedUrl, expiresAt };
}
export async function approveDraft(db: DB, userId: string, workspaceId: string, draftId: string, requestUrl: string) {
  await authorize(db, workspaceId, true, true);
  const c = await connection(workspaceId);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin.from("campaign_monitor_drafts").select("*").eq("id", draftId).eq("workspace_id", workspaceId).eq("created_by", userId).maybeSingle();
  if (error || !row) throw new Error("This review isn't available.");
  assertReview({ status: row.status, expiresAt: row.expires_at, connectionAt: row.connection_at }, c.at);
  const input = draftInput.parse(row.input);
  const { data: project } = await db.from("projects").select("id").eq("id", row.project_id).eq("workspace_id", workspaceId).is("deleted_at", null).maybeSingle();
  if (!project) throw new Error("This reel isn't available any more.");
  const client = (await clients(c.key)).find((v) => v.id === row.client_id);
  const list = client && (await lists(c.key, client.id)).find((v) => v.id === row.list_id);
  if (!client || !list || client.name !== row.client_name || list.name !== row.list_name) throw new Error("The selected account or list changed. Review the draft again.");
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
  const tokenHash = await hashToken(token);
  return createReviewedDraft({
    claim: async () => {
      const { data, error: claimError } = await supabaseAdmin.from("campaign_monitor_drafts").update({ status: "creating", token_hash: tokenHash })
        .eq("id", draftId).eq("workspace_id", workspaceId).eq("created_by", userId).eq("status", "review").gt("expires_at", new Date().toISOString()).select("id");
      if (claimError) throw new Error("Couldn't record approval. No draft was created.");
      return !!data?.length;
    },
    create: async () => {
      const url = contentUrl(requestUrl, draftId, token);
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      if (!response.ok || await response.text() !== row.html) throw new Error("Draft content isn't available on this preview yet. No Campaign Monitor draft was created.");
      const campaignId = await request<unknown>(c.key, `/campaigns/${row.client_id}.json`, {
        Name: `Gravity Pants ${draftId}`, Subject: input.subject, FromName: input.fromName, FromEmail: input.fromEmail,
        ReplyTo: input.replyTo, HtmlUrl: url, ListIDs: [row.list_id], InlineCss: true,
      });
      if (typeof campaignId !== "string" || !/^[a-f0-9]{32}$/i.test(campaignId)) throw new Error("Campaign Monitor didn't confirm draft creation.");
      return campaignId;
    },
    finish: async (status, id) => {
      const { error: finishError } = await supabaseAdmin.from("campaign_monitor_drafts").update({ status, campaign_id: id }).eq("id", draftId).eq("workspace_id", workspaceId);
      if (finishError) throw new Error("Couldn't save the creation receipt.");
    },
  });
}
export async function draftHistory(db: DB, workspaceId: string, projectId: string): Promise<DraftReceipt[]> {
  await authorize(db, workspaceId, true, false);
  const { data: project } = await db.from("projects").select("id").eq("id", projectId).eq("workspace_id", workspaceId).maybeSingle();
  if (!project) throw new Error("This reel isn't available.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("campaign_monitor_drafts").select("id,file_name,input,client_name,list_name,status,campaign_id,created_at")
    .eq("workspace_id", workspaceId).eq("project_id", projectId).neq("status", "review").order("created_at", { ascending: false }).limit(30);
  if (error) throw new Error("Couldn't load Campaign Monitor drafts.");
  return (data ?? []).map((r) => ({ id: r.id, fileName: r.file_name, subject: draftInput.parse(r.input).subject, clientName: r.client_name,
    listName: r.list_name, status: r.status, campaignId: r.campaign_id, createdAt: r.created_at }));
}