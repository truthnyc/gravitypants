import { describe, expect, it, vi, beforeEach } from "vitest";
const mocks = vi.hoisted(() => ({ from: vi.fn(), eq: vi.fn(), range: vi.fn(), row: null as unknown }));
vi.mock("@/lib/site/reels.server", () => ({ publicClient: () => ({ from: mocks.from }) }));
import { publishedBlogPage, publishedBlogPost } from "@/lib/site/blog.server";
beforeEach(() => {
  vi.clearAllMocks(); mocks.row = null;
  const chain: any = { select: vi.fn(() => chain), order: vi.fn(() => chain), eq: mocks.eq.mockReturnValue(null), maybeSingle: vi.fn(() => Promise.resolve({ data: mocks.row, error: null })), range: mocks.range.mockResolvedValue({ data: [], count: 0, error: null }) };
  mocks.eq.mockReturnValue(chain); mocks.from.mockReturnValue(chain);
});
describe("public blog isolation", () => {
  it("reads only public snapshots, never the draft table", async () => {
    expect(await publishedBlogPage(1)).toEqual({ posts: [], total: 0 });
    expect(mocks.from).toHaveBeenCalledWith("blog_publications");
    expect(mocks.from).not.toHaveBeenCalledWith("blog_drafts");
  });
  it("returns no public article for an unpublished slug", async () => {
    expect(await publishedBlogPost("product-link-to-three-reel-ideas")).toBeNull();
    expect(mocks.eq).toHaveBeenCalledWith("doc->>slug", "product-link-to-three-reel-ideas");
    expect(mocks.from).not.toHaveBeenCalledWith("blog_drafts");
  });
  it("paginates new publications instead of loading the whole collection", async () => {
    await publishedBlogPage(3);
    expect(mocks.range).toHaveBeenCalledWith(24, 35);
  });
});
