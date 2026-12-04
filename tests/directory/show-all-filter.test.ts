import { describe, expect, it } from "vitest";
import { showAllChecked, showAllLabel, showReelsAction, toggleShowAll } from "../../src/components/directory/FilterBar";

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
    // Unticking while every reel is already hidden asks for nothing, so the button leaves things alone.
    expect(showReelsAction(false)).toBe("none");
    expect(showReelsAction(null)).toBe("none");
  });
});

describe("Directory Clear all after Show all", () => {
  it("offers Clear all while every reel is showing, and the box starts ticked", () => {
    expect(showAllLabel("categories", true)).toBe("Clear all categories");
    expect(showAllChecked(null, true)).toBe(true);
  });
  it("still says Show all when nothing has been revealed", () => {
    expect(showAllLabel("categories", false)).toBe("Show all categories");
    expect(showAllChecked(null, false)).toBe(false);
  });
  it("unticks Clear all on the first tap, and re-ticks on the second", () => {
    const unticked = toggleShowAll(null, true);
    expect(showAllChecked(unticked, true)).toBe(false);
    expect(showAllChecked(toggleShowAll(unticked, true), true)).toBe(true);
  });
  it("applying an unticked Clear all drops the Show all", () => {
    expect(showReelsAction(toggleShowAll(null, true), true)).toBe("hide-all");
  });
  it("leaves things alone when the tick box was not touched", () => {
    expect(showReelsAction(null, true)).toBe("none");
    expect(showReelsAction(null, false)).toBe("none");
  });
  it("reveals every reel again if Clear all is unticked then ticked back", () => {
    const backOn = toggleShowAll(toggleShowAll(null, true), true);
    expect(showReelsAction(backOn, true)).toBe("none");
  });
});
