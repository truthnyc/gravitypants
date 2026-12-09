import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { hasTeamChannels } from "./channel-access";

/** Uses the caller-scoped billing RPC; never trusts a browser plan or a staff role. */
export async function requireTeamChannels(sb: SupabaseClient<Database>, workspaceId: string) {
  const { data: member, error: memberError } = await sb.rpc("is_workspace_member", { _ws: workspaceId });
  if (memberError || member !== true) throw new Error("You don't have access to this workspace.");
  await requireTeamChannelPlan(sb, workspaceId);
}

/** Only for verified OAuth states and trusted jobs; callers must authorize workspace access first. */
export async function requireTeamChannelPlan(sb: SupabaseClient<Database>, workspaceId: string) {
  const { data, error } = await sb.rpc("workspace_is_team", { _ws: workspaceId });
  if (error || !hasTeamChannels({ team: data === true })) {
    throw new Error("Connections, channel publishing and Results are part of the Team plan.");
  }
}