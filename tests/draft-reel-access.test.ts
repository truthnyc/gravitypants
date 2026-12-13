import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
const ai = vi.hoisted(() => vi.fn(async () => [{ name: "Story", frames: [] }]));
vi.mock("@/lib/stillframe/draft-reel.server", () => ({ draftReelCopy: ai, DraftError: class extends Error {} }));
const flag = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/stillframe/draft-reel-flag", async (orig) => {
  const real = await orig<typeof import("@/lib/stillframe/draft-reel-flag")>();
  return { ...real, get DRAFT_REEL_FOR_CUSTOMERS() { return flag.on; } };
});
import { draftReel } from "@/lib/stillframe/draft-reel.functions";

const projectId = "11111111-1111-4111-8111-111111111111";
const workspaceId = "22222222-2222-4222-8222-222222222222";
type Invoke = (args: { data: { projectId: string; brand: string }; context: { supabase: unknown } }) => Promise<unknown>;
const invoke = draftReel as unknown as Invoke;
function client({ plan = "team", admin = false, allowed = true, claimError = false } = {}) {
  const rpc = vi.fn(async (name: string) => {
    if (name === "effective_billing") return { data: { plan, status: "active" }, error: null };
    if (name === "is_platform_admin") return { data: admin, error: null };
    return { data: { allowed, resetsAt: "2026-12-14T00:00:00Z" }, error: claimError ? new Error("offline") : null };
  });
  const from = vi.fn((table: string) => {
    const chain = {
      select: () => chain, eq: () => chain, order: () => chain,
      maybeSingle: async () => ({ data: { id: projectId, workspace_id: workspaceId, brand_kit_id: null, primary_format: "1:1" } }),
      limit: async () => ({ data: table === "frames" ? [{ photo: { path: `${workspaceId}/photo/test.jpg` }, headline: null, subline: null }] : [] }),
    };
    return chain;
  });
  return { rpc, from, storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: "https://example.com/photo.jpg" } }) }) } };
}
beforeEach(() => { ai.mockClear(); flag.on = true; });
describe("drafting server access", () => {
  it("blocks Free plans before claiming allowance or calling AI", async () => {
    const supabase = client({ plan: "trial" });
    expect(await invoke({ data: { projectId, brand: "Test" }, context: { supabase } })).toEqual({ locked: true });
    expect(supabase.rpc).not.toHaveBeenCalledWith("claim_reel_draft", expect.anything());
    expect(ai).not.toHaveBeenCalled();
  });
  it("makes no AI call or photo read when the workspace reaches 20 drafts", async () => {
    const supabase = client({ allowed: false });
    expect(await invoke({ data: { projectId, brand: "Test" }, context: { supabase } })).toMatchObject({ variants: [], resetsAt: "2026-12-14T00:00:00Z" });
    expect(ai).not.toHaveBeenCalled();
    expect(supabase.from).not.toHaveBeenCalledWith("frames");
  });
  it("fails closed when the durable claim fails", async () => {
    const supabase = client({ claimError: true });
    await invoke({ data: { projectId, brand: "Test" }, context: { supabase } });
    expect(ai).not.toHaveBeenCalled();
  });
  it("claims each retry before invoking AI, even if the previous answer was discarded", async () => {
    const supabase = client();
    await invoke({ data: { projectId, brand: "Test" }, context: { supabase } });
    await invoke({ data: { projectId, brand: "Test" }, context: { supabase } });
    expect(supabase.rpc.mock.calls.filter(([name]) => name === "claim_reel_draft")).toHaveLength(2);
    expect(ai).toHaveBeenCalledTimes(2);
    const claimIndex = supabase.rpc.mock.calls.findIndex(([name]) => name === "claim_reel_draft");
    const claimOrder = supabase.rpc.mock.invocationCallOrder[claimIndex];
    const aiOrder = ai.mock.invocationCallOrder[0];
    expect(claimOrder).toBeDefined(); expect(aiOrder).toBeDefined();
    if (claimOrder === undefined || aiOrder === undefined) throw new Error("Missing calls");
    expect(claimOrder).toBeLessThan(aiOrder);
  });
  it("permits Starter with the workspace brief and a transient note", async () => {
    const supabase = client({ plan: "starter" });
    await invoke({ data: { projectId, brand: "Test", note: "From $48" } as { projectId: string; brand: string }, context: { supabase } });
    expect(ai).toHaveBeenCalledWith(expect.objectContaining({ note: "From $48", brief: null }));
    expect(supabase.from).toHaveBeenCalledWith("brand_kit");
  });
  it("permits verified staff on a Free workspace", async () => {
    const supabase = client({ plan: "trial", admin: true });
    await invoke({ data: { projectId, brand: "Test" }, context: { supabase } });
    expect(ai).toHaveBeenCalledTimes(1);
  });
});
describe("Draft this reel hidden from customers", () => {
  it("ships switched off for customers and visible to staff", async () => {
    const real = await vi.importActual<typeof import("@/lib/stillframe/draft-reel-flag")>("@/lib/stillframe/draft-reel-flag");
    expect(real.DRAFT_REEL_FOR_CUSTOMERS).toBe(false);
    expect(real.canUseDraftReel(false)).toBe(false);
    expect(real.canUseDraftReel(true)).toBe(true);
  });
  it("refuses a paid non-staff caller with no claim and no AI call", async () => {
    flag.on = false;
    const supabase = client({ plan: "team" });
    await expect(invoke({ data: { projectId, brand: "Test" }, context: { supabase } })).rejects.toThrow("Not available");
    expect(supabase.rpc).not.toHaveBeenCalledWith("claim_reel_draft", expect.anything());
    expect(ai).not.toHaveBeenCalled();
  });
  it("still lets staff draft while the flag is off", async () => {
    flag.on = false;
    const supabase = client({ plan: "team", admin: true });
    await invoke({ data: { projectId, brand: "Test" }, context: { supabase } });
    expect(ai).toHaveBeenCalledTimes(1);
  });
});
