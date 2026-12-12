import { describe, expect, it } from "vitest";
import { keepsReel, movePaths, pathsUnder } from "@/lib/stillframe/reel-retention";

const ws = "11111111-1111-1111-1111-111111111111";
const ed = "22222222-2222-2222-2222-222222222222";

describe("reel retention on client deletion", () => {
  it("keeps public, in-review and Showcase reels only", () => {
    expect(keepsReel({ status: "live", in_showcase: false })).toBe(true);
    expect(keepsReel({ status: "in_review", in_showcase: false })).toBe(true);
    expect(keepsReel({ status: "hidden", in_showcase: true })).toBe(true);
    expect(keepsReel({ status: "draft", in_showcase: false })).toBe(false);
  });
  it("finds a photo used only at a secondary size", () => {
    const frame = { photo: { path: `${ws}/photo/a.jpg` }, format_overrides: { "4x5": { photo: { path: `${ws}/photo/only-45.jpg` } } } };
    expect(pathsUnder(frame, ws).sort()).toEqual([`${ws}/photo/a.jpg`, `${ws}/photo/only-45.jpg`]);
  });
  it("moves every reference, prefixed ones included", () => {
    expect(movePaths(`media:${ws}/exports/x/v.mp4`, ws, ed)).toBe(`media:${ed}/exports/x/v.mp4`);
    expect(movePaths({ a: [`${ws}/p.jpg`] }, ws, ed)).toEqual({ a: [`${ed}/p.jpg`] });
  });
});
