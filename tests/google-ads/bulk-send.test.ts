import { describe, expect, it } from "vitest";
import { sendGoogleReels, type GoogleBulkResult } from "@/lib/reels/google-bulk-send";
const file = (ratio = "9:16", kind = "mp4", stamp = "2026-12-18") => ({ ratio, kind, stamp, path: `${stamp}/${ratio}.${kind}` });
describe("bulk Google Ads sending", () => {
  it("sends every selected reel sequentially, even beyond twenty, without repeating IDs", async () => {
    let active = 0, peak = 0;
    const sent: string[] = [];
    const ids = Array.from({ length: 25 }, (_, i) => String(i));
    const results = await sendGoogleReels([...ids, "0"], async () => [file()], async (id) => {
      active++; peak = Math.max(peak, active); await Promise.resolve(); sent.push(id); active--; return { ok: true, state: "processing" };
    }, () => {});
    expect(sent).toEqual(ids); expect(peak).toBe(1); expect(results).toHaveLength(25);
  });
  it("uses the newest supported video with the Google size preference", async () => {
    const paths: string[] = [];
    await sendGoogleReels(["a"], async () => [file("9:16", "mp4", "2026-12-17"), file("1:1"), file("16:9"), file("4:5")], async (_, path) => { paths.push(path); return { ok: true, state: "ready" }; }, () => {});
    expect(paths).toEqual(["2026-12-18/16:9.mp4"]);
  });
  it("skips GIFs and unsupported or missing exports without sending", async () => {
    let calls = 0;
    const results = await sendGoogleReels(["gif", "wide", "empty"], async (id) => id === "empty" ? [] : [file(id === "gif" ? "1:1" : "5:4", id === "gif" ? "gif" : "mp4")], async () => { calls++; return { ok: true, state: "ready" }; }, () => {});
    expect(calls).toBe(0); expect(results.map((r) => r.status)).toEqual(["skipped", "skipped", "skipped"]);
  });
  it("continues after failures, preserves errors and distinguishes already-ready videos", async () => {
    const updates: GoogleBulkResult[] = [];
    const results = await sendGoogleReels(["load", "send", "reject", "ready"], async (id) => { if (id === "load") throw new Error("Couldn't load exports"); return [file()]; }, async (id) => { if (id === "send") throw new Error("Connection lost"); return id === "reject" ? { ok: false, error: "Reconnect Google Ads" } : { ok: true, state: "ready" }; }, (r) => updates.push(r));
    expect(results.map((r) => r.status)).toEqual(["failed", "failed", "failed", "ready"]);
    expect(results.map((r) => r.message)).toEqual(["Couldn't load exports", "Connection lost", "Reconnect Google Ads", "Already in Google Ads"]); expect(updates).toEqual(results);
  });
});
