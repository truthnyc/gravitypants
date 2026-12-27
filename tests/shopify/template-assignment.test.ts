import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), row: { version: 2, shopify_stores: [] as string[] }, stores: ["client-a.myshopify.com"] }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate: ((input: unknown) => unknown) | undefined;
  const chain = { middleware: () => chain, inputValidator: (fn: (input: unknown) => unknown) => { validate = fn; return chain; }, handler: (run: unknown) => ({ validate, run }) };
  return chain;
} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { adminTemplatePublish } from "@/lib/stillframe/admin-templates.functions";

const fn = adminTemplatePublish as unknown as { validate: (data: unknown) => any; run: (input: { data: any; context: any }) => Promise<unknown> };
const doc = { name: "Client look", slug: "client-look", description: "", format: "9:16", is_reusable: true, featured: false, thumbnail_url: null,
  style: { background_color: "#FFFFFF", headline: { font: null, weight: 700, size_px: 96, color: "#000000" }, subline: { font: null, size_px: 44, color: "#000000" }, text_position: "center", logo_position: "top-right" },
  slides: [{ role: "Hook", duration_sec: 2.5, transition_in: "none", text_animation: "none", photo_motion: "none", headline_placeholder: "", subline_placeholder: "" }] };
const input = { id: "11111111-1111-4111-8111-111111111111", doc, audience: [], featured: false, newBadge: false, shopifyStores: ["client-a.myshopify.com"] };
const context = (staff = true) => ({ userId: "staff", supabase: { rpc: vi.fn().mockResolvedValue({ data: staff, error: null }) } });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.row = { version: 2, shopify_stores: [] };
  mocks.stores = ["client-a.myshopify.com"];
  mocks.update.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  mocks.from.mockImplementation((table: string) => {
    if (table === "templates") {
      const chain = { eq: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: mocks.row }) };
      chain.eq.mockReturnValue(chain);
      return { select: () => chain, update: mocks.update };
    }
    if (table === "shopify_shops") return { select: () => ({ in: () => ({ is: () => Promise.resolve({ data: mocks.stores.map((shop_domain) => ({ shop_domain })), error: null }) }) }) };
    return { insert: vi.fn().mockResolvedValue({ error: null }) };
  });
});
describe("staff template store assignments", () => {
  it("saves the selected stores with the published version and keeps an audit trail", async () => {
    expect(await fn.run({ data: fn.validate(input), context: context() })).toEqual({ ok: true });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ shopify_stores: ["client-a.myshopify.com"], status: "published", version: 3 }));
    expect(mocks.from).toHaveBeenCalledWith("admin_audit_log");
    expect(mocks.from).toHaveBeenCalledWith("template_events");
  });
  it("rejects unconnected stores before changing a template", async () => {
    mocks.stores = [];
    await expect(fn.run({ data: fn.validate(input), context: context() })).rejects.toThrow("Choose connected Shopify stores only.");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("rejects nonportrait store-only templates", async () => {
    await expect(fn.run({ data: fn.validate({ ...input, doc: { ...doc, format: "1:1" } }), context: context() })).rejects.toThrow("must use 9:16");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("checks staff permissions before reading stores or writing assignments", async () => {
    await expect(fn.run({ data: fn.validate(input), context: context(false) })).rejects.toBeInstanceOf(Response);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("omitting store settings cannot silently make a private template shared", async () => {
    mocks.row.shopify_stores = ["client-a.myshopify.com"];
    const { shopifyStores: _stores, ...oldInput } = input;
    await fn.run({ data: fn.validate(oldInput), context: context() });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ shopify_stores: ["client-a.myshopify.com"] }));
  });
});