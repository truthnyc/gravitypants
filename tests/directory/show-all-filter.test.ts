import { describe, expect, it } from "vitest";
import { showAllChecked, showReelsAction, toggleShowAll } from "../../src/components/directory/FilterBar";

describe("Directory Show all tick box", () => {
  it("is not ticked when a list opens", () => {
    expect(showAllChecked(null)).toBe(false);
  });
  it("ticks on the first tap", () => {
    expect(showAllChecked(toggleShowAll(null))).toBe(true);
  });
  it("unticks on the second tap", () => {
    expect(showAllChecked(toggleShowAll(toggleShowAll(null)))).toBe(false);
  });
  it("Show reels reveals every reel only when ticked", () => {
    expect(showReelsAction(true)).toBe("show-all");
    expect(showReelsAction(false)).toBe("hide-all");
    expect(showReelsAction(null)).toBe("none");
  });
});
