import { describe, expect, it } from "vitest";
import { BLOCK_GAP, MAX_PX_PER_SEC, MIN_BLOCK, PX_PER_SEC, fitScale, rulerTicks, timelineLayout, xAt } from "@/components/editor/timeline";

describe("timeline layout", () => {
  it("makes block widths proportional to duration", () => {
    const l = timelineLayout([2.5, 5]);
    expect(l.blocks[0]!.w).toBe(2.5 * PX_PER_SEC);
    expect(l.blocks[1]!.w).toBe(2 * l.blocks[0]!.w);
    expect(l.blocks[1]!.x).toBe(l.blocks[0]!.w + BLOCK_GAP);
  });

  it("keeps a very short frame wide enough for its controls", () => {
    expect(timelineLayout([0.5]).blocks[0]!.w).toBe(MIN_BLOCK);
  });

  it("stretches a short reel to the free width, within limits", () => {
    expect(fitScale([2.5, 2.5], 0, 300 + 2 * BLOCK_GAP)).toBe(60);
    expect(fitScale([2.5, 2.5], 0, 5000)).toBe(MAX_PX_PER_SEC);
    expect(fitScale([10, 10, 10], 0, 300)).toBe(PX_PER_SEC);
  });

  it("puts the playhead inside the frame that is playing", () => {
    const l = timelineLayout([2.5, 2.5, 2.5], 2);
    expect(xAt(l, 0)).toBe(0);
    expect(xAt(l, 2.5)).toBe(l.blocks[1]!.x);
    expect(xAt(l, 3.75)).toBe(l.blocks[1]!.x + l.blocks[1]!.w / 2);
    expect(xAt(l, 8.5)).toBe(l.end!.x + l.end!.w / 2);
    expect(xAt(l, 99)).toBe(l.width);
  });

  it("marks every second on the ruler, end card included", () => {
    const l = timelineLayout([2.5, 2.5], 2);
    const ticks = rulerTicks(l);
    expect(ticks.map((t) => t.label)).toEqual(["0s", "1s", "2s", "3s", "4s", "5s", "6s", "7s"]);
    expect(ticks[5]!.x).toBe(l.end!.x);
  });
});
