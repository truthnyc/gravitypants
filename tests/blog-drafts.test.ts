import { describe, expect, it, vi, beforeEach } from "vitest";
import { blogSaveSchema, publicationDoc, publicationPost, reservedBlogSlug } from "@/lib/site/blog-admin";
const mocks = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), upsert: vi.fn(), row: { doc: {}, updated_at: "stamp" } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate: (d: unknown) => unknown;
  const chain = { middleware: () => chain, inputValidator: (fn: typeof validate) => { validate = fn; return chain; }, handler: (run: unknown) => ({ validate, run }) };
  return chain;
} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { adminBlogAction, adminBlogGet, adminBlogSave, adminBlogVisualUpload, adminBlogVisualSources, adminBlogReelExamples } from "@/lib/stillframe/admin.functions";
const doc = { title: "A product story", slug: "a-product-story", dek: "A useful description", seoTitle: "", tag: "How to", content: "## Start here\n\nUse your own photographs." };
const id = "11111111-1111-4111-8111-111111111111";
type FunctionTest = { validate: (input: unknown) => any; run: (input: { data: any; context: any }) => Promise<any> };
const save = adminBlogSave as unknown as FunctionTest, action = adminBlogAction as unknown as FunctionTest, get = adminBlogGet as unknown as FunctionTest;
const context = (staff = true) => ({ userId: "staff", supabase: { rpc: vi.fn().mockResolvedValue({ data: staff, error: null }) } });
beforeEach(() => {
  vi.clearAllMocks(); mocks.row = { doc, updated_at: "stamp" };
  mocks.from.mockImplementation((table: string) => {
    const chain: any = { eq: vi.fn(() => chain), select: vi.fn(() => chain), maybeSingle: vi.fn().mockResolvedValue({ data: table === "blog_drafts" ? mocks.row : null, error: null }) };
    return { select: () => chain, update: mocks.update.mockReturnValue(chain), upsert: mocks.upsert.mockResolvedValue({ error: null }), insert: vi.fn().mockResolvedValue({ error: null }), delete: () => ({ eq: vi.fn().mockResolvedValue({ error: null }) }) };
  });
});
describe("private blog drafts", () => {
  it("keeps notes out of published snapshots", () => {
    expect(publicationDoc({ ...doc, review_notes: "Private note" } as typeof doc)).toEqual(doc);
  });
  it("does not write a public version when saving a draft", async () => {
    mocks.row = { ...mocks.row, id, updated_at: "stamp" } as typeof mocks.row;
    await save.run({ data: save.validate({ id, updatedAt: "stamp", doc, reviewNotes: "Private" }), context: context() });
    expect(mocks.from).not.toHaveBeenCalledWith("blog_publications");
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ doc, review_notes: "Private" }));
  });
  it("publishes only after an explicit publish action", async () => {
    await action.run({ data: action.validate({ id, updatedAt: "stamp", action: "publish" }), context: context() });
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ id, doc }));
    expect(mocks.from).toHaveBeenCalledWith("admin_audit_log");
  });
  it("rejects stale approval instead of publishing changed content", async () => {
    await expect(action.run({ data: { id, updatedAt: "old", action: "publish" }, context: context() })).rejects.toThrow("changed elsewhere");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it.each([save, action, get, adminBlogVisualUpload as unknown as FunctionTest, adminBlogVisualSources as unknown as FunctionTest, adminBlogReelExamples as unknown as FunctionTest])("rejects non-staff before accessing private data", async (fn) => {
    await expect(fn.run({ data: { id, doc }, context: context(false) })).rejects.toBeInstanceOf(Response);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("rejects incomplete drafts and unsafe slugs", () => {
    expect(blogSaveSchema.safeParse({ id: null, updatedAt: null, doc: { ...doc, title: "" }, reviewNotes: "" }).success).toBe(false);
    expect(blogSaveSchema.safeParse({ id: null, updatedAt: null, doc: { ...doc, slug: "../private" }, reviewNotes: "" }).success).toBe(false);
  });
  it("reserves existing article URLs", () => {
    expect(reservedBlogSlug("how-to-turn-photos-into-a-video")).toBe(true);
    expect(reservedBlogSlug(doc.slug)).toBe(false);
  });
  it("adapts a published snapshot to the existing blog layout", () => {
    expect(publicationPost(doc, "2026-12-27T16:00:00Z")).toMatchObject({ title: doc.title, markdown: doc.content, date: "December 27, 2026", body: [] });
  });
  it('saves new visual references privately without changing the published snapshot', async () => {
    const visual = { id, source: 'guide:export', width: 1440, height: 870, alt: 'Export screen', caption: 'Choose a size.', afterHeading: '' };
    const illustrated = { ...doc, visuals: [visual] };
    mocks.row = { ...mocks.row, id, updated_at: 'stamp' } as typeof mocks.row;
    await save.run({ data: save.validate({ id, updatedAt: 'stamp', doc: illustrated, reviewNotes: 'Private' }), context: context() });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ doc: illustrated }));
    expect(mocks.from).not.toHaveBeenCalledWith('blog_publications');
  });
});
