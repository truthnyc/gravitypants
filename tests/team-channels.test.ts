import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { hasTeamChannels } from "@/lib/stillframe/channel-access";
import { requireTeamChannels, requireTeamChannelPlan } from "@/lib/stillframe/channel-access.server";
import { COMPARE } from "@/lib/stillframe/plans-config";
import { canUseWith } from "@/lib/stillframe/plan";

const workspaceId = "00000000-0000-4000-8000-000000000015";
function client(member: boolean, team: boolean | null, failed = false) {
  const rpc = vi.fn(async (name: string) => ({ data: name === "is_workspace_member" ? member : team, error: failed && name === "workspace_is_team" ? { message: "Unavailable" } : null }));
  return { rpc, sb: { rpc } as unknown as SupabaseClient<Database> };
}

describe("Team-only channels, sending and Results", () => {
  it("keeps channel actions blocked while the plan is loading", () => expect(hasTeamChannels(undefined)).toBe(false));
  it("allows the Team workspace entitlement", () => expect(hasTeamChannels({ team: true })).toBe(true));
  it("does not give non-Team workspaces channel access", () => expect(hasTeamChannels({ team: false })).toBe(false));
  it.each(["starter", "simple", "business", null])("does not grant channels to the %s plan, including trials or staff callers", (tier) => {
    expect(canUseWith({ paid: tier !== null, team: false, tier, trial: tier === null, admin: true, exports: null }, "channels")).toBe(false);
  });
  it("prices connections, sending, Meta publishing and unified Results only on Team", () => {
    const group = COMPARE.find((g) => g.group === "Channels & publishing");
    if (!group) throw new Error("Missing channel entitlements");
    expect(group.rows).toHaveLength(4);
    for (const row of group.rows) expect(row.cells).toEqual([false, false, false, true]);
  });
  it("checks the actual workspace entitlement before a server action", async () => {
    const { sb, rpc } = client(true, true);
    await expect(requireTeamChannels(sb, workspaceId)).resolves.toBeUndefined();
    expect(rpc).toHaveBeenCalledWith("workspace_is_team", { _ws: workspaceId });
  });
  it("rejects a non-Team server action even for a workspace member", async () => {
    await expect(requireTeamChannels(client(true, false).sb, workspaceId)).rejects.toThrow("Team plan");
  });
  it("rejects a caller outside the workspace even when its plan is Team", async () => {
    const { sb, rpc } = client(false, true);
    await expect(requireTeamChannels(sb, workspaceId)).rejects.toThrow("access");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("fails closed if billing is unavailable", async () => {
    await expect(requireTeamChannels(client(true, null, true).sb, workspaceId)).rejects.toThrow("Team plan");
  });
  it("rejects an OAuth return or queued job after the Team entitlement ends", async () => {
    await expect(requireTeamChannelPlan(client(true, false).sb, workspaceId)).rejects.toThrow("Team plan");
  });
});