import { describe, expect, it } from "vitest";
import { FORMAT_USE, logoBox } from "@/lib/stillframe/brand-preview";

describe("brand kit sizes", () => {
  it("labels each size with its use", () => {
    expect(FORMAT_USE["1:1"].use).toBe("Feed");
    expect(FORMAT_USE["4:5"].use).toBe("Feed");
    expect(FORMAT_USE["9:16"].use).toBe("Reels & Stories");
    expect(FORMAT_USE["16:9"].use).toBe("YouTube");
    expect(FORMAT_USE["5:4"].use).toBe("Landscape");
  });
  it("marks only 4:5 and 9:16 as best for Meta ads", () => {
    const best = Object.entries(FORMAT_USE).filter(([, v]) => v.meta).map(([k]) => k).sort();
    expect(best).toEqual(["4:5", "9:16"]);
  });
  it("places the logo at the chosen corner and size", () => {
    expect(logoBox("bottom-right", 20)).toEqual({ left: "95%", top: "95%", width: "20%", transform: "translate(-100%, -100%)" });
    expect(logoBox("top-left", 16).left).toBe("5%");
  });
});
