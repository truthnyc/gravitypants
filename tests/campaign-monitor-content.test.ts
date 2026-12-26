import { describe, expect, it, vi } from "vitest";
import { serveDraftContent } from "@/lib/campaign-monitor/content.server";
import { hashToken } from "@/lib/campaign-monitor/api.server";
const id = "00000000-0000-4000-8000-000000000016", token = "a".repeat(64);
const request = () => new Request(`https://example.com/api/public/campaign-monitor/draft/${id}?token=${token}`);
describe("Campaign Monitor approved content", () => {
  it("keeps unsigned requests private without reading any row", async () => {
    const lookup = vi.fn();
    const response = await serveDraftContent(new Request(`https://example.com/${id}`), id, lookup);
    expect(response.status).toBe(404); expect(lookup).not.toHaveBeenCalled();
  });
  it("rejects invalid and wrong tokens", async () => {
    expect((await serveDraftContent(new Request(`https://example.com/${id}?token=invalid`), id, vi.fn())).status).toBe(404);
    const response = await serveDraftContent(request(), id, async () => ({ html: "private", token_hash: "different", expires_at: new Date(Date.now() + 60000).toISOString(), status: "created" }));
    expect(response.status).toBe(404); expect(await response.text()).not.toContain("private");
  });
  it("rejects expired links and reviews without creation approval", async () => {
    const hash = await hashToken(token), future = new Date(Date.now() + 60000).toISOString();
    for (const values of [{ status: "created", expires_at: "2020-01-01" }, { status: "review", expires_at: future }, { status: "unknown", expires_at: future }, { status: "created", expires_at: "bad" }]) {
      const response = await serveDraftContent(request(), id, async () => ({ html: "private", token_hash: hash, ...values }));
      expect(response.status).toBe(404);
    }
  });
  it("returns only approved raw HTML with no cache, indexing or script execution", async () => {
    const html = "<!doctype html><html><body><p>Approved content</p></body></html>", hash = await hashToken(token);
    const lookup = vi.fn(async () => ({ html, token_hash: hash, expires_at: new Date(Date.now() + 60000).toISOString(), status: "creating" }));
    const response = await serveDraftContent(request(), id, lookup);
    expect(response.status).toBe(200); expect(await response.text()).toBe(html);
    expect(lookup).toHaveBeenCalledWith(id, hash);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(response.headers.get("X-Robots-Tag")).toContain("noindex");
    expect(response.headers.get("Content-Type")).toContain("text/plain");
    expect(response.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
  });
});