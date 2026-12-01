import { describe, expect, it } from "vitest";
import { summarizeLive } from "@/lib/stillframe/live-traffic";

const now = Date.parse("2026-12-01T12:00:00Z");
const at = (minAgo: number) => new Date(now - minAgo * 60000).toISOString();
const row = (v: string, minAgo: number, extra: Partial<{ path: string; referrer: string | null; utm_source: string | null; device: string }> = {}) =>
  ({ visitor_id: v, path: "/", referrer: null, utm_source: null, device: "desktop", created_at: at(minAgo), ...extra });

describe("live traffic", () => {
  it("counts only visitors seen in the last 5 minutes", () => {
    expect(summarizeLive([row("a", 1), row("b", 4.9), row("c", 6)], now).now).toBe(2);
  });
  it("counts a visitor once, on their latest page", () => {
    const s = summarizeLive([row("a", 3, { path: "/pricing" }), row("a", 1, { path: "/reels" })], now);
    expect(s.now).toBe(1);
    expect(s.pages).toEqual([{ name: "/reels", count: 1 }]);
  });
  it("labels the source by campaign, then referrer, else Direct", () => {
    const s = summarizeLive([row("a", 1, { utm_source: "google", referrer: "x.com" }), row("b", 1, { referrer: "instagram.com" }), row("c", 1)], now);
    expect(s.sources.map((x) => x.name).sort()).toEqual(["Direct", "google", "instagram.com"]);
  });
});
