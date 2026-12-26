import { describe, expect, it, vi } from "vitest";
import { assertReview, contentUrl, createReviewedDraft, draftHtml, draftInput, draftApprovalInput, providerProblem } from "@/lib/campaign-monitor/draft";
const input = { workspaceId: "00000000-0000-4000-8000-000000000015", projectId: "00000000-0000-4000-8000-000000000016", stamp: "2026-12-26T16-00-00Z", name: "reel_1080x1350.gif", clientId: "a".repeat(32), listId: "b".repeat(32), subject: "Our reel", fromName: "Brand", fromEmail: "sender@example.com", replyTo: "reply@example.com", body: "Our latest reel", imageAlt: "A product reel", mailingAddress: "123 Test Street" };
describe("Campaign Monitor draft rules", () => {
  it("requires explicit creation and content-sharing approval", () => {
    const approval = { workspaceId: input.workspaceId, draftId: input.projectId, approved: true, shareContent: true };
    expect(draftApprovalInput.safeParse(approval).success).toBe(true);
    expect(draftApprovalInput.safeParse({ ...approval, approved: false }).success).toBe(false);
    expect(draftApprovalInput.safeParse({ ...approval, shareContent: false }).success).toBe(false);
  });
  it("requires a saved GIF, not an MP4 or a traversal path", () => {
    expect(draftInput.safeParse(input).success).toBe(true);
    for (const name of ["reel.mp4", "../reel.gif", "a/b.gif", "a\\b.gif"]) expect(draftInput.safeParse({ ...input, name }).success).toBe(false);
    expect(draftInput.safeParse({ ...input, stamp: "../other" }).success).toBe(false);
  });
  it("requires an existing-list identifier and sender details", () => {
    for (const value of [{ listId: "" }, { clientId: "" }, { fromEmail: "bad" }, { replyTo: "bad" }, { subject: "" }, { fromName: "Brand\r\nBcc: other@example.com" }, { mailingAddress: "" }]) expect(draftInput.safeParse({ ...input, ...value }).success).toBe(false);
  });
  it("escapes all submitted content and preserves the required unsubscribe tag", () => {
    const html = draftHtml({ ...input, body: '<script>alert(1)</script>', imageAlt: '" onerror="alert(1)' }, "https://example.com/owned.gif");
    expect(html).not.toContain("<script>"); expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&quot; onerror=&quot;"); expect(html).toContain("<unsubscribe>Unsubscribe</unsubscribe>");
    expect(html).not.toContain("cm_dontimportimage");
    expect(() => draftHtml(input, "javascript:alert(1)")).toThrow();
  });
  it("expires reviews and rejects approvals after a reconnect", () => {
    const review = { status: "review", expiresAt: "2026-12-26T16:10:00Z", connectionAt: "2026-12-26T16:00:00Z" };
    expect(() => assertReview(review, review.connectionAt, Date.parse("2026-12-26T16:05:00Z"))).not.toThrow();
    expect(() => assertReview(review, review.connectionAt, Date.parse(review.expiresAt))).toThrow("expired");
    expect(() => assertReview(review, "2026-12-26T16:04:00Z", Date.parse("2026-12-26T16:05:00Z"))).toThrow("changed");
    expect(() => assertReview({ ...review, status: "unknown" }, review.connectionAt)).toThrow("already attempted");
  });
  it("uses the corresponding preview or published deployment for content", () => {
    expect(new URL(contentUrl("http://localhost:8080/", "id", "token")).hostname).toBe("project--4f242291-4ce3-4b10-9afe-98cd7661d4c7-dev.lovable.app");
    const url = new URL(contentUrl("https://gravitypants.com/", "id", "token"));
    expect(url.hostname).toBe("project--4f242291-4ce3-4b10-9afe-98cd7661d4c7.lovable.app");
    expect(url.pathname).toBe("/api/public/campaign-monitor/draft/id");
  });
  it("creates once across concurrent duplicate approvals", async () => {
    let claimed = false;
    const create = vi.fn(async () => "c".repeat(32)), finish = vi.fn(async () => {});
    const deps = { claim: async () => { if (claimed) return false; claimed = true; return true; }, create, finish };
    const results = await Promise.all([createReviewedDraft(deps), createReviewedDraft(deps)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1); expect(create).toHaveBeenCalledTimes(1);
    expect(finish).toHaveBeenCalledWith("created", "c".repeat(32));
  });
  it("never retries an uncertain creation and saves an unknown receipt", async () => {
    const create = vi.fn(async () => { throw new Error("Connection lost"); }), finish = vi.fn(async () => {});
    const result = await createReviewedDraft({ claim: async () => true, create, finish });
    expect(result.ok).toBe(false); expect(create).toHaveBeenCalledTimes(1); expect(finish).toHaveBeenCalledWith("unknown", null);
    if (!result.ok) expect(result.error).toContain("nothing was sent");
  });
  it("preserves a confirmed provider ID when saving the receipt fails", async () => {
    const finish = vi.fn().mockRejectedValueOnce(new Error("Save failed")).mockResolvedValueOnce(undefined);
    const result = await createReviewedDraft({ claim: async () => true, create: async () => "c".repeat(32), finish });
    expect(result.ok).toBe(false); expect(finish).toHaveBeenLastCalledWith("unknown", "c".repeat(32));
  });
  it("gives safe reasons for provider failures", () => {
    expect(providerProblem(401)).toContain("key"); expect(providerProblem(403)).toContain("permissions");
    expect(providerProblem(429)).toContain("busy"); expect(providerProblem(503)).toContain("trouble");
  });
});