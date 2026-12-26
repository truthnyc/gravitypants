import { afterEach, describe, expect, it, vi } from "vitest";
import { clients, lists, request } from "@/lib/campaign-monitor/api.server";
afterEach(() => vi.unstubAllGlobals());
describe("brand Campaign Monitor API", () => {
  it("creates a draft with the brand key and never calls a send endpoint", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify("c".repeat(32)), { status: 201 })); vi.stubGlobal("fetch", fetcher);
    const result = await request("test-brand-key", `/campaigns/${"a".repeat(32)}.json`, { Subject: "Reel", HtmlUrl: "https://example.com/approved", ListIDs: ["b".repeat(32)] });
    expect(result).toBe("c".repeat(32)); expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.createsend.com/api/v3.3/campaigns/${"a".repeat(32)}.json`);
    expect(url).not.toContain("/send"); expect(options.method).toBe("POST");
    expect((options.headers as Record<string, string>)["Authorization"]).toBe(`Basic ${btoa("test-brand-key:x")}`);
  });
  it("returns only client and list names/IDs, not subscriber records", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify([{ ClientID: "a".repeat(32), Name: "Brand" }])))
      .mockResolvedValueOnce(new Response(JSON.stringify([{ ListID: "b".repeat(32), Name: "Newsletter" }]))); vi.stubGlobal("fetch", fetcher);
    expect(await clients("test-key")).toEqual([{ id: "a".repeat(32), name: "Brand" }]);
    expect(await lists("test-key", "a".repeat(32))).toEqual([{ id: "b".repeat(32), name: "Newsletter" }]);
    expect(fetcher.mock.calls.every(([url]) => !String(url).includes("subscribers"))).toBe(true);
  });
  it("reports provider failure without exposing its raw text or credential", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("private response test-key", { status: 403 })));
    await expect(request("test-key", "/clients.json")).rejects.toThrow("permissions");
    expect(console.error).toHaveBeenCalledWith("Campaign Monitor brand request failed", 403, "private response [redacted]");
    vi.restoreAllMocks();
  });
});