import { describe, expect, it } from "vitest";
import { clock, frameRange, initialPanelOpen } from "../src/components/editor/edit-panel";

describe("edit panel", () => {
  it("starts collapsed under 1280px when nothing is saved", () => {
    expect(initialPanelOpen(null, 1279)).toBe(false);
    expect(initialPanelOpen(null, 1280)).toBe(true);
  });
  it("remembers the saved choice at any width", () => {
    expect(initialPanelOpen("open", 1100)).toBe(true);
    expect(initialPanelOpen("collapsed", 1600)).toBe(false);
  });
  it("shows a frame's time range", () => {
    expect(frameRange([{ duration_sec: 2.5 }, { duration_sec: 2.5 }], 1)).toBe("0:02.50–0:05.00");
    expect(clock(61.5)).toBe("1:01.50");
  });
});
