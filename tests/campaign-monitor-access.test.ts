import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
const mocks = vi.hoisted(() => ({ clients: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/campaign-monitor/api.server", () => ({ clients: mocks.clients, encryptionKey: () => "test-encryption-key", lists: vi.fn(), request: vi.fn(), hashToken: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { connectChannel, disconnectChannel, reviewDraft } from "@/lib/campaign-monitor/channel.server";
const ws = "00000000-0000-4000-8000-000000000015", user = "00000000-0000-4000-8000-000000000016";
function db(member: boolean, team: boolean, admin: boolean) {
  const rpc = vi.fn(async (name: string) => ({ data: name === "is_workspace_member" ? member : name === "workspace_is_team" ? team : admin, error: null }));
  return { rpc, client: { rpc } as unknown as SupabaseClient<Database> };
}
beforeEach(() => { mocks.clients.mockReset(); mocks.from.mockReset(); });
describe("Campaign Monitor workspace gates", () => {
  it("rejects outsiders before reading credentials or calling Campaign Monitor", async () => {
    await expect(connectChannel(db(false, true, true).client, user, ws, "test-key")).rejects.toThrow("access");
    expect(mocks.clients).not.toHaveBeenCalled(); expect(mocks.from).not.toHaveBeenCalled();
  });
  it("rejects Starter and Free before using a provider key", async () => {
    await expect(connectChannel(db(true, false, true).client, user, ws, "test-key")).rejects.toThrow("Team");
    expect(mocks.clients).not.toHaveBeenCalled(); expect(mocks.from).not.toHaveBeenCalled();
  });
  it("rejects ordinary members even on Team", async () => {
    await expect(connectChannel(db(true, true, false).client, user, ws, "test-key")).rejects.toThrow("owners and admins");
    expect(mocks.clients).not.toHaveBeenCalled(); expect(mocks.from).not.toHaveBeenCalled();
  });
  it("saves ciphertext with the requested workspace and never returns the key", async () => {
    mocks.clients.mockResolvedValue([{ id: "a".repeat(32), name: "Brand" }]);
    const upsert = vi.fn(async () => ({ error: null })); mocks.from.mockReturnValue({ upsert });
    const result = await connectChannel(db(true, true, true).client, user, ws, "test-brand-key");
    expect(result).toEqual({ ok: true }); expect(mocks.from).toHaveBeenCalledWith("campaign_monitor_connections");
    expect(upsert.mock.calls[0]?.[0]).toMatchObject({ workspace_id: ws, connected_by: user });
    const saved = upsert.mock.calls[0]?.[0] as unknown as { api_key_enc: string };
    expect(saved.api_key_enc).toMatch(/^v1:/); expect(saved.api_key_enc).not.toContain("test-brand-key");
  });
  it("permits disconnect after downgrade without trapping the saved connection", async () => {
    const eq = vi.fn(async () => ({ error: null })); mocks.from.mockReturnValue({ delete: () => ({ eq }), update: () => ({ eq }) });
    const { client, rpc } = db(true, false, true);
    await expect(disconnectChannel(client, ws)).resolves.toEqual({ ok: true });
    expect(rpc).not.toHaveBeenCalledWith("workspace_is_team", expect.anything());
    expect(eq).toHaveBeenCalledWith("workspace_id", ws);
  });
  it("gates draft review before touching any export or provider account", async () => {
    const input = { workspaceId: ws } as Parameters<typeof reviewDraft>[2];
    await expect(reviewDraft(db(true, false, true).client, user, input)).rejects.toThrow("Team");
    expect(mocks.from).not.toHaveBeenCalled(); expect(mocks.clients).not.toHaveBeenCalled();
  });
});