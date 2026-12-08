import { describe, expect, it } from "vitest";
import { fileLabel } from "@/components/reels/ExportsList";

describe("Exports file labels", () => {
  it("reads the size from the file name", () => {
    expect(fileLabel("reel_1080x1350.mp4")).toBe("4:5 vertical · MP4");
    expect(fileLabel("reel_1080x1080.gif")).toBe("1:1 square · GIF");
  });
  it("falls back to the file name", () => {
    expect(fileLabel("reel.mp4")).toBe("reel.mp4");
  });
});
