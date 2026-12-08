import { describe, expect, it } from "vitest";
import { exportedFormats, ratioOf } from "../src/lib/reels/formats";

describe("export size to reel size", () => {
  it("maps 1080x1350 to 4:5", () => expect(ratioOf(1080, 1350)).toBe("4:5"));
  it("maps 1080x1920 to 9:16", () => expect(ratioOf(1080, 1920)).toBe("9:16"));
  it("maps 1920x1080 to 16:9", () => expect(ratioOf(1920, 1080)).toBe("16:9"));
  it("maps 1080x1080 to 1:1 and 1350x1080 to 5:4", () => { expect(ratioOf(1080, 1080)).toBe("1:1"); expect(ratioOf(1350, 1080)).toBe("5:4"); });
  it("keeps 4:5 for the reported reel's exports", () =>
    expect(exportedFormats(["20-years_1080x1350.mp4", "20-years_1080x1080.mp4", "20-years_1350x1080.mp4"])).toEqual(["4:5", "1:1", "5:4"]));
});
