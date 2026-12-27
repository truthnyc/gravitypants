import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (fn: unknown) => fn };
  return builder;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/stillframe/plan", () => ({ planTier: () => "team" }));
const stripe = vi.hoisted(() => ({
  subscriptions: { retrieve: vi.fn(async () => ({ id: "sub_current", items: { data: [] } })) },
  prices: { list: vi.fn(async () => ({ data: [{ id: "price_storage" }] })) },
  subscriptionItems: { create: vi.fn(async () => ({})) },
}));
vi.mock("@/lib/stripe.server", () => ({ createStripeClient: () => stripe, getStripeErrorMessage: () => "Payment failed" }));
import { getStorageUsage, setStorageAddon } from "@/lib/stillframe/storage.functions";
import { STORAGE_PLAN_REQUIRED } from "@/lib/stillframe/storage-billing";

const ws = "11111111-1111-4111-8111-111111111111";
const payer = "22222222-2222-4222-8222-222222222222";
function client(subscription: string | null, admin = true) {
  const eq = vi.fn();
  const chain = {
    select: () => chain,
    eq: (column: string, value: string) => { eq(column, value); return chain; },
    maybeSingle: async () => ({ data: { plan: subscription ? "team" : "trial", status: "active", stripe_subscription_id: subscription, storage_addon_units: 0 } }),
  };
  return { eq, from: () => chain, rpc: async (name: string) => ({ data: name === "is_workspace_admin" ? admin : name === "billing_source" ? payer : name === "workspace_storage_files" ? [] : { plan: "team" } }) };
}
type Invoke = (args: { data: { workspaceId: string; units: number; environment: "sandbox" }; context: { supabase: unknown } }) => Promise<unknown>;
const invoke = setStorageAddon as unknown as Invoke;
const read = getStorageUsage as unknown as (args: { data: { workspaceId: string }; context: { supabase: unknown } }) => Promise<{ canAddStorage: boolean; paid: boolean }>;
beforeEach(() => vi.clearAllMocks());
describe("storage add-on server", () => {
  it("reports granted access without offering an unbillable add-on", async () => {
    const supabase = client(null);
    expect(await read({ data: { workspaceId: ws }, context: { supabase } })).toMatchObject({ paid: true, canAddStorage: false });
    expect(await invoke({ data: { workspaceId: ws, units: 1, environment: "sandbox" }, context: { supabase } })).toEqual({ error: STORAGE_PLAN_REQUIRED });
    expect(stripe.subscriptions.retrieve).not.toHaveBeenCalled();
    expect(stripe.subscriptionItems.create).not.toHaveBeenCalled();
  });
  it("keeps normal add-ons on the paying brand's subscription", async () => {
    const supabase = client("sub_current");
    expect(await read({ data: { workspaceId: ws }, context: { supabase } })).toMatchObject({ canAddStorage: true });
    expect(await invoke({ data: { workspaceId: ws, units: 1, environment: "sandbox" }, context: { supabase } })).toEqual({ units: 1 });
    expect(supabase.eq).toHaveBeenCalledWith("workspace_id", payer);
    expect(stripe.subscriptionItems.create).toHaveBeenCalledWith({ subscription: "sub_current", price: "price_storage", quantity: 1, proration_behavior: "create_prorations" });
  });
  it("preserves the owner/admin billing permission check", async () => {
    expect(await invoke({ data: { workspaceId: ws, units: 1, environment: "sandbox" }, context: { supabase: client("sub_current", false) } })).toEqual({ error: "Only the brand owner or an admin can change billing." });
    expect(stripe.subscriptions.retrieve).not.toHaveBeenCalled();
  });
});