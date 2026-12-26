import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const state = vi.hoisted(() => ({ allowed: true, meta: {} as Record<string, unknown> }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: state.meta }), useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@/lib/stillframe/plan", () => ({ usePlanAccess: () => ({ canUse: () => state.allowed }), openUpgrade: vi.fn() }));
vi.mock("@/lib/meta/publish.functions", () => ({ confirmPublish: vi.fn(), getCreativePreviews: vi.fn(), getReelMeta: vi.fn(), goLive: vi.fn(), retryPublish: vi.fn(), startPublish: vi.fn() }));
vi.mock("@/components/meta/MetaActions", () => ({ MetaActions: () => null }));
import { PublishToMeta } from "@/components/meta/PublishToMeta";

const render = (reelKey = "own:test") => renderToStaticMarkup(createElement(PublishToMeta, { reelKey, title: "Test reel", hasVideo: true }));
describe("Meta publishing display", () => {
  beforeEach(() => {
    state.allowed = true;
    state.meta = { ready: true, canPublish: true, placeholderIssues: [], editId: null, job: null, ads: [], currency: "USD" };
  });
  it("hides the empty box and duplicate button on own reels", () => {
    expect(render()).not.toContain("Meta ads");
    expect(render()).not.toContain("Publish to Meta");
  });
  it("does not duplicate the top upgrade action on own reels", () => {
    state.allowed = false;
    expect(render()).toBe("");
    expect(render("client:test")).toContain("Publish to Meta");
  });
  it.each(["queued", "running", "failed", "review"])("keeps the box for %s creation", (status) => {
    state.meta.job = { id: "job", status: status === "review" ? "done" : status, payload: { step: status === "review" ? "review" : "upload" } };
    const html = render();
    expect(html).toContain("Meta ads");
    expect(html).not.toContain("Publish to Meta");
    if (status === "review") expect(html).toContain("Review and create");
  });
  it("keeps existing ads and Go live without a second publish button", () => {
    state.meta.ads = [{ id: "ad", name: "Existing paused ad", effectiveStatus: "PAUSED" }];
    state.meta.isOwner = true;
    const html = render();
    expect(html).toContain("Existing paused ad");
    expect(html).toContain("Go live");
    expect(html).not.toContain("Publish to Meta");
  });
  it("preserves the original button and empty box on staff-made reels", () => {
    const html = render("client:test");
    expect(html).toContain("Meta ads");
    expect(html).toContain("Publish to Meta");
    expect(html).toContain("Create a paused Facebook and Instagram ad from this reel.");
  });
});
