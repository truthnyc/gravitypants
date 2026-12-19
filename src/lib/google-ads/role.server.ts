// The caller's place in a workspace, read as the signed-in person so RLS applies.
type Sb = import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>;

export async function roleIn(sb: Sb, workspaceId: string, userId: string) {
  const [{ data: me }, { data: w }] = await Promise.all([
    sb.from("workspace_members").select("role").eq("workspace_id", workspaceId).eq("user_id", userId).maybeSingle(),
    sb.from("workspaces").select("owner_id").eq("id", workspaceId).maybeSingle(),
  ]);
  if (!me) throw new Error("You don't have access to this workspace.");
  const isOwner = w?.owner_id === userId;
  return { isOwner, canManage: isOwner || me.role === "admin" || me.role === "owner" };
}
