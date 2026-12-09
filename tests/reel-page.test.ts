import { describe, expect, it } from "vitest";
import { downloadChoices, fileInfo, neighbours, tabOr } from "@/lib/reels/reel-page";
import { placeholderPhotos } from "@/lib/stillframe/placeholder-text";

describe("reel page", () => {
  it("download menu lists only exported main sizes, newest file per size, in 1:1, 4:5, 5:4, 9:16 order", () => {
    const files = [
      { path: "new/a_1080x1350.mp4", name: "a_1080x1350.mp4" },
      { path: "new/a_1080x1350.gif", name: "a_1080x1350.gif" },
      { path: "new/a_1080x1080.mp4", name: "a_1080x1080.mp4" },
      { path: "old/a_1080x1350.mp4", name: "a_1080x1350.mp4" },
      { path: "old/a_1920x1080.mp4", name: "a_1920x1080.mp4" },
    ];
    const c = downloadChoices(files);
    expect(c.map((x) => x.ratio)).toEqual(["1:1", "4:5"]);
    expect(c[1]!.path).toBe("new/a_1080x1350.mp4");
  });
  it("reads resolution from the file name", () => {
    expect(fileInfo("Spring_1080x1920.mp4")).toMatchObject({ width: 1080, height: 1920, ratio: "9:16", kind: "mp4" });
  });
  it("previous and next follow the filtered list order", () => {
    expect(neighbours(["a", "b", "c"], "b")).toEqual({ prev: "a", next: "c", index: 1 });
    expect(neighbours(["a", "b", "c"], "a").prev).toBeNull();
    expect(neighbours(["a", "b"], "z").index).toBe(-1);
  });
  it("unknown tab falls back to Overview", () => { expect(tabOr("nope")).toBe("overview"); });
  it("old Edit tab links open Overview", () => { expect(tabOr("edit")).toBe("overview"); });
  it("flags bracketed template text before export", () => {
    expect(placeholderPhotos([{ headline: { text: "Real line" } }, { headline: { text: "[Your headline]" } }, { subline: { text: "[Your text]" } }])).toEqual([2, 3]);
  });
});

describe("placeholder check uses size-specific text", () => {
  it("ignores starter base text replaced in every exported size", () => {
    const f = { headline: { text: "[Your headline]" }, format_overrides: { "1:1": { headline: { text: "20 Years" } }, "4:5": { headline: { text: "2007" } } } };
    expect(placeholderPhotos([f], ["1:1", "4:5"])).toEqual([]);
    expect(placeholderPhotos([f])).toEqual([]);
    expect(placeholderPhotos([f], ["9:16"])).toEqual([1]);
  });
});
