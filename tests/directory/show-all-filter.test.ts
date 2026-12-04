import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyLabel, browseAllSearch, clearFiltersSearch, keepAllAfterPick, pageAction } from "../../src/lib/directory/filter-controls";
import { gridHidden } from "../../src/lib/directory/settings";

const none = { picks: 0, q: "", all: false };

describe("Browse all reels", () => {
  it("is offered when nothing is picked", () => {
    expect(pageAction(none)).toBe("browse");
  });
  it("sets all=1 and shows the grid in one click", () => {
    expect(browseAllSearch.all).toBe(1);
    expect(gridHidden({ hideGridUntilFilter: true }, browseAllSearch.all === 1)).toBe(false);
  });
});

describe("Clear filters", () => {
  it("is offered for any pick, search text or Browse all", () => {
    expect(pageAction({ ...none, picks: 1 })).toBe("clear");
    expect(pageAction({ ...none, q: "cozy" })).toBe("clear");
    expect(pageAction({ ...none, all: true })).toBe("clear");
  });
  it("resets every filter, the search and all", () => {
    for (const k of ["q", "category", "brand", "mood", "occasion", "season", "setting", "all"] as const) expect(clearFiltersSearch[k]).toBeUndefined();
  });
});

describe("Filter panels", () => {
  it("no longer have Show all boxes", () => {
    const src = readFileSync("src/components/directory/FilterBar.tsx", "utf8");
    expect(src).not.toMatch(/Show all|role="checkbox"/);
  });
  it("apply button pluralises and says No matches at 0", () => {
    expect(applyLabel(14)).toBe("Show 14 reels");
    expect(applyLabel(1)).toBe("Show 1 reel");
    expect(applyLabel(0)).toBe("No matches");
  });
  it("picking a filter after Browse all narrows the results", () => {
    expect(keepAllAfterPick(true, 1)).toBe(false);
    expect(keepAllAfterPick(true, 0)).toBe(true);
  });
});
