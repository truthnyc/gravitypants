import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isAllowedOrigin, metaDialogUrl, META_CALLBACK_PATH, type MetaAssets } from "./meta";

const ws = z.object({ workspaceId: z.string().uuid() });

async function assertMember(sb: { rpc: (fn: "is_workspace_member", a: { _ws: string }) => PromiseLike<{ data: boolean | null }> }, workspaceId: string) {
  const { data } = await sb.rpc("is_workspace_member", { _ws: workspaceId });
  if (!data) throw new Error("You don't have access to this workspace.");
}

export const getMetaStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.workspaceId);
    const { metaEnv } = await import("./meta.server");
    const configured = metaEnv() !== null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("meta_connections")
      .select("meta_user_name, assets, ad_account_id, page_id, instagram_id, pixel_id, connected_at")
      .eq("workspace_id", data.workspaceId)
      .maybeSingle();
    if (!row) return { configured, connected: false as const };
    return {
      configured,
      connected: true as const,
      userName: row.meta_user_name,
      connectedAt: row.connected_at,
      assets: row.assets as unknown as MetaAssets,
      selected: { adAccountId: row.ad_account_id, pageId: row.page_id, instagramId: row.instagram_id, pixelId: row.pixel_id },
    };
  });

export const startMetaConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.extend({ origin: z.string().max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.workspaceId);
    if (!isAllowedOrigin(data.origin)) return { ok: false as const, error: "Connect Meta from gravitypants.com." };
    const { metaEnv, signMetaState } = await import("./meta.server");
    const env = metaEnv();
    if (!env) return { ok: false as const, error: "Meta connection isn't available yet." };
    const state = await signMetaState({ ws: data.workspaceId, uid: context.userId, origin: data.origin, exp: Date.now() + 15 * 60_000 }, env.secret);
    return { ok: true as const, url: metaDialogUrl({ appId: env.appId, configId: env.configId, redirectUri: `${data.origin}${META_CALLBACK_PATH}`, state }) };
  });

const id = z.string().regex(/^(act_)?\d{1,30}$/).nullable();
export const selectMetaAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.extend({ adAccountId: id, pageId: id, instagramId: id, pixelId: id }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.workspaceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("meta_connections").select("assets").eq("workspace_id", data.workspaceId).maybeSingle();
    if (!row) return { ok: false as const, error: "Connect Meta first." };
    const a = row.assets as unknown as MetaAssets;
    // Only assets the brand actually shared with us can be chosen.
    const acc = data.adAccountId ? a.adAccounts.find((x) => x.id === data.adAccountId) : null;
    const page = data.pageId ? a.pages.find((x) => x.id === data.pageId) : null;
    const ig = data.instagramId ? a.instagram.find((x) => x.id === data.instagramId) : null;
    const px = data.pixelId ? a.pixels.find((x) => x.id === data.pixelId) : null;
    if ((data.adAccountId && !acc) || (data.pageId && !page) || (data.instagramId && !ig) || (data.pixelId && !px)) return { ok: false as const, error: "That account wasn't shared with Gravity Pants. Reconnect Meta to share it." };
    const { error } = await supabaseAdmin.from("meta_connections").update({
      ad_account_id: acc?.id ?? null, ad_account_name: acc?.name ?? null,
      page_id: page?.id ?? null, page_name: page?.name ?? null,
      instagram_id: ig?.id ?? null, instagram_name: ig?.name ?? null,
      pixel_id: px?.id ?? null,
    }).eq("workspace_id", data.workspaceId);
    if (error) throw new Error("Couldn't save your choice.");
    return { ok: true as const };
  });

export const disconnectMeta = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ws.parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.workspaceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("meta_connections").delete().eq("workspace_id", data.workspaceId);
    return { ok: true };
  });
