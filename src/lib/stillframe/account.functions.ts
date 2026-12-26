import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Deletes one of the caller's own exports: files and the export record. The usage record is kept, so the export still counts toward the plan limit. */
export const deleteMyExport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ workspaceId: z.string().uuid(), projectId: z.string().uuid(), stamp: z.string().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: member } = await context.supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("workspace_id", data.workspaceId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!member) throw new Error("You can only delete exports from your own account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const store = supabaseAdmin.storage.from("media");
    const dir = `${data.workspaceId}/exports/${data.projectId}/${data.stamp}`;
    const { data: files } = await store.list(dir, { limit: 1000 });
    const paths = (files ?? []).filter((f) => f.id).map((f) => `${dir}/${f.name}`);
    if (paths.length) await store.remove(paths);
    // export_usage is intentionally kept: deleting files must not refund the export or let plan limits be bypassed.
    await supabaseAdmin.from("exports").delete().eq("workspace_id", data.workspaceId).eq("stamp", data.stamp);
    return { ok: true };
  });

/** Deletes the caller's owned workspaces (rows + files) and their account. */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const uid = context.userId;
    const { data: owned } = await supabaseAdmin.from("workspaces").select("id").eq("owner_id", uid);
    const store = supabaseAdmin.storage.from("media");

    async function removeTree(prefix: string) {
      const { data } = await store.list(prefix, { limit: 1000 });
      const files: string[] = [];
      for (const item of data ?? []) {
        const p = `${prefix}/${item.name}`;
        if (item.id) files.push(p);
        else await removeTree(p);
      }
      if (files.length) await store.remove(files);
    }

    const { preserveWorkspaceReels } = await import("./reel-retention.server");
    for (const w of owned ?? []) {
      await preserveWorkspaceReels(supabaseAdmin, w.id);
      await removeTree(w.id);
      await supabaseAdmin.from("projects").delete().eq("workspace_id", w.id);
      await supabaseAdmin.from("assets").delete().eq("workspace_id", w.id);
      await supabaseAdmin.from("brand_kit").delete().eq("workspace_id", w.id);
      await supabaseAdmin.from("workspaces").delete().eq("id", w.id);
    }
    await supabaseAdmin.from("workspace_members").delete().eq("user_id", uid);
    await supabaseAdmin.from("profiles").delete().eq("user_id", uid);
    const { error } = await supabaseAdmin.auth.admin.deleteUser(uid);
    if (error) throw new Error("Could not delete the account");
    return { ok: true };
  });

/** Owner deletes one workspace: published and in-review reels (with their files) move to Gravity Pants first. */
export const deleteOwnWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ workspaceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: mine } = await context.supabase.from("workspace_members").select("workspace_id, role").eq("user_id", context.userId);
    if (!(mine ?? []).some((m: any) => m.workspace_id === data.workspaceId && m.role === "owner")) throw new Error("Only the owner can delete this brand");
    if ((mine ?? []).length < 2) throw new Error("You can't delete your only brand");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: b } = await supabaseAdmin.from("workspace_billing").select("stripe_subscription_id, status, cancel_at_period_end").eq("workspace_id", data.workspaceId).maybeSingle();
    if (b?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(b.status) && !b.cancel_at_period_end)
      throw new Error("This brand has an active paid plan. Cancel it in Manage Billing first");
    const { preserveWorkspaceReels, removeWorkspaceFiles } = await import("./reel-retention.server");
    await preserveWorkspaceReels(supabaseAdmin, data.workspaceId);
    const { error } = await context.supabase.rpc("delete_workspace" as never, { _ws: data.workspaceId } as never);
    if (error) {
      console.error("delete_workspace failed", data.workspaceId, error.message);
      if (error.message.includes("permission_log")) throw new Error("This brand has a recorded sharing permission, so it can't be deleted yet");
      throw new Error(error.message);
    }
    // Storage refuses direct SQL deletes, so files go through the Storage API once the rows are gone.
    try {
      const { failed } = await removeWorkspaceFiles(supabaseAdmin, data.workspaceId);
      if (failed) console.error("workspace file cleanup incomplete", data.workspaceId, failed);
    } catch (e) {
      console.error("workspace file cleanup failed", data.workspaceId, e);
    }
    return { ok: true };
  });
