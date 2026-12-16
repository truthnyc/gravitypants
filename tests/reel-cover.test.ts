import { describe, expect, it } from "vitest";
import { coverIndex } from "@/lib/reels/cover";

const frames = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("reel thumbnail slide", () => {
  it("uses the first slide until one is picked", () => {
    expect(coverIndex(frames, null)).toBe(0);
    expect(coverIndex(frames, undefined)).toBe(0);
  });
  it("uses the picked slide", () => {
    expect(coverIndex(frames, "c")).toBe(2);
  });
  it("falls back to the first slide when the picked one was deleted", () => {
    expect(coverIndex(frames, "gone")).toBe(0);
  });
});
