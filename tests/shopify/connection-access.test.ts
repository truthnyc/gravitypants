import { describe, expect, it, vi } from "vitest";
import { shopifyConnectionAccessProblem, SHOPIFY_CONNECT_PROBLEMS as P } from "@/lib/stillframe/shopify-connect";

const client = (member: boolean, admin: boolean, team: boolean, failure?: string) => ({
  rpc: vi.fn(async (fn: string) => ({ data: fn === "is_workspace_member" ? member : fn === "is_workspace_admin" ? admin : team, error: fn === failure ? { message: "private detail" } : null })),
});

describe("Shopify connection access reasons", () => {
  it("rejects non-members before checking privileged access", async () => {
    const sb = client(false, true, true);
    expect(await shopifyConnectionAccessProblem(sb, "workspace", true)).toBe(P.noAccess);
    expect(sb.rpc).toHaveBeenCalledTimes(1);
  });
  it("rejects members who are not owners/admins", async () => {
    expect(await shopifyConnectionAccessProblem(client(true, false, true), "workspace", true)).toBe(P.notAdmin);
  });
  it("requires Team for connecting", async () => {
    expect(await shopifyConnectionAccessProblem(client(true, true, false), "workspace", true)).toBe(P.notTeam);
  });
  it("allows Team owners/admins to connect", async () => {
    expect(await shopifyConnectionAccessProblem(client(true, true, true), "workspace", true)).toBeNull();
  });
  it("allows owners/admins to disconnect after downgrading without querying the plan", async () => {
    const sb = client(true, true, false);
    expect(await shopifyConnectionAccessProblem(sb, "workspace", false)).toBeNull();
    expect(sb.rpc).not.toHaveBeenCalledWith("workspace_is_team", expect.anything());
  });
  it.each(["is_workspace_member", "is_workspace_admin"])("reports an access-check failure safely (%s)", async (fn) => {
    expect(await shopifyConnectionAccessProblem(client(true, true, true, fn), "workspace", true)).toBe(P.accessCheck);
  });
  it("distinguishes an unavailable plan check from a non-Team plan", async () => {
    expect(await shopifyConnectionAccessProblem(client(true, true, true, "workspace_is_team"), "workspace", true)).toBe(P.planCheck);
  });
});