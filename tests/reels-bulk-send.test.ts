import { describe, expect, it } from "vitest";
import { pickBulkExport, sourceScope } from "@/lib/reels/bulk-send";

const f = (ratio: string, kind: string, stamp = "2026-12-08") => ({ ratio, kind, stamp, name: `${ratio}.${kind}` });

describe("bulk Shopify export picking", () => {
  it("prefers the 4:5 MP4", () => expect(pickBulkExport([f("1:1", "mp4"), f("9:16", "mp4"), f("4:5", "mp4"), f("4:5", "gif")])?.name).toBe("4:5.mp4"));
  it("falls back to 9:16 when there is no 4:5 MP4", () => expect(pickBulkExport([f("1:1", "mp4"), f("9:16", "mp4"), f("4:5", "gif")])?.name).toBe("9:16.mp4"));
  it("falls back to 1:1 next", () => expect(pickBulkExport([f("5:4", "mp4"), f("1:1", "mp4"), f("1:1", "gif")])?.name).toBe("1:1.mp4"));
  it("uses a GIF when no preferred MP4 exists", () => expect(pickBulkExport([f("16:9", "mp4"), f("1:1", "gif")])?.name).toBe("1:1.gif"));
  it("only looks at the newest export", () => expect(pickBulkExport([f("4:5", "mp4", "2026-11-01"), f("1:1", "mp4", "2026-12-08")])?.name).toBe("1:1.mp4"));
  it("skips a reel with no saved export", () => expect(pickBulkExport([])).toBeNull());
});

describe("Source filter", () => {
  it("shows everything by default", () => expect(sourceScope([])).toEqual({ own: true, ownOnAimanteOnly: false, origins: ["staff", "live"] }));
  it("Made by Gravity Pants hides own reels", () => expect(sourceScope(["staff"])).toEqual({ own: false, ownOnAimanteOnly: false, origins: ["staff"] }));
  it("On Aimanté keeps only own reels on Aimanté", () => expect(sourceScope(["live"])).toEqual({ own: true, ownOnAimanteOnly: true, origins: ["live"] }));
});
