import { describe, expect, it } from "vitest";
import { pickVideoFile, budgetProblem } from "../src/lib/meta/publish";
import { rangeDates, resolvedIds } from "../src/lib/meta/reporting";
import { placeholderPhotos } from "../src/lib/stillframe/placeholder-text";

describe("Publish to Meta video choice", () => {
  it("prefers 4:5, then 9:16, then 1:1", () => {
    expect(pickVideoFile(["a_1080x1080.mp4", "a_1080x1920.mp4", "a_1080x1350.mp4"])).toBe("a_1080x1350.mp4");
    expect(pickVideoFile(["a_1080x1080.mp4", "a_1080x1920.mp4"])).toBe("a_1080x1920.mp4");
    expect(pickVideoFile(["a_1920x1080.mp4", "a_1080x1080.mp4"])).toBe("a_1080x1080.mp4");
  });
});

describe("daily budget cap", () => {
  it("blocks a value above the cap before sending", () => {
    expect(budgetProblem(26, 25)).not.toBeNull();
    expect(budgetProblem(25, 25)).toBeNull();
  });
});

describe("Results date ranges", () => {
  it("covers 7, 28 and 90 days ending today", () => {
    expect(rangeDates("7", "2026-12-08")).toEqual({ since: "2026-12-02", until: "2026-12-08", range: "7" });
    expect(rangeDates("28", "2026-12-08").since).toBe("2026-11-11");
    expect(rangeDates("90", "2026-12-08").since).toBe("2026-09-10");
  });
  it("uses a custom range and never runs past today", () => {
    expect(rangeDates("custom", "2026-12-08", "2026-11-01", "2026-12-20")).toEqual({ since: "2026-11-01", until: "2026-12-08", range: "custom" });
  });
});

describe("Activity resolved issues", () => {
  it("folds a failure that later succeeded for the same action and item", () => {
    const rows = [
      { id: "3", at: "3", action: "budget_campaign", objectId: "1", success: true },
      { id: "2", at: "2", action: "budget_campaign", objectId: "1", success: false },
      { id: "1", at: "1", action: "status_ad", objectId: "9", success: false },
    ];
    expect([...resolvedIds(rows)]).toEqual(["2"]);
  });
});

describe("placeholder text check", () => {
  it("names photos that still hold template starter text", () => {
    expect(placeholderPhotos([{ headline: { text: "Spring linen" } }, { headline: { text: "Your headline" } }, { subline: { text: "A short line" } }])).toEqual([2, 3]);
  });
});

import { videoFileLabel as vfl } from "@/lib/meta/publish";
describe("picked video label", () => {
  it("names shape, size and export date", () => {
    expect(vfl("reel_1080x1350.mp4", "2026-12-06T10:00:00Z")).toBe("4:5 vertical · 1080×1350 · exported Dec 6");
  });
  it("omits the date when unknown", () => {
    expect(vfl("reel_1080x1920.mp4", null)).toBe("9:16 vertical · 1080×1920");
  });
});
