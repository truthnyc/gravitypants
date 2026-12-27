import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn(), errorTable: "", selects: [] as string[] }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain: any = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { adminPublishedList } from "@/lib/stillframe/admin-publish.functions";
const context = { userId: "admin", supabase: { rpc: async () => ({ data: true, error: null }) } };
const run = () => (adminPublishedList as any)({ context });
beforeEach(() => {
  mocks.errorTable = ""; mocks.selects = []; vi.clearAllMocks();
  mocks.from.mockImplementation((table: string) => {
    let editorial = false;
    const chain: any = {
      select: (value: string) => { mocks.selects.push(value); return chain; },
      is: () => chain, or: () => chain, in: () => chain,
      like: () => { editorial = true; return chain; },
      then: (resolve: (value: unknown) => unknown) => resolve({
        error: mocks.errorTable === table ? { message: "query failed" } : null,
        data: table === "directory_reels" ? [{ id: "r", ad_id: "p", status: "live", directory_brands: { name: "Brand" } }]
          : table === "projects" ? [{ id: "p", name: "Reel", workspace_id: "w", updated_at: "2026-12-27" }]
          : editorial ? [] : [{ id: "w", name: "Client brand" }],
      }),
    }; return chain;
  });
});
describe("admin published reels", () => {
  it("lists a live reel and resolves its brand name without a missing relationship", async () => {
    expect(await run()).toMatchObject([{ projectId: "p", brand: "Brand", workspace: "Client brand", status: "Live on Aimanté" }]);
    expect(mocks.selects.some((select) => select.includes("workspaces("))).toBe(false);
  });
  it.each(["directory_reels", "projects", "workspaces"])("reports a %s read failure instead of an empty list", async (table) => {
    mocks.errorTable = table;
    await expect(run()).rejects.toThrow("Couldn't load published reels. Try again.");
  });
});
