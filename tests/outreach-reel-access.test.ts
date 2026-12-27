import { describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain: any = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn }; return chain;
} }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: vi.fn() }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { adminOpenOutreachReel, adminOutreachReelDetail, adminReplaceOutreachReel } from "@/lib/stillframe/admin.functions";
describe("invitation reel staff access", () => {
  it.each([adminOpenOutreachReel, adminOutreachReelDetail, adminReplaceOutreachReel])("refuses non-staff before accessing privileged data", async (fn) => {
    mocks.from.mockClear();
    await expect((fn as any)({ data: {}, context: { userId: "member", supabase: { rpc: async () => ({ data: false, error: null }) } } })).rejects.toMatchObject({ status: 404 });
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("refuses a failed staff check", async () => {
    mocks.from.mockClear();
    await expect((adminOpenOutreachReel as any)({ data: {}, context: { userId: "member", supabase: { rpc: async () => ({ data: true, error: {} }) } } })).rejects.toMatchObject({ status: 404 });
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
