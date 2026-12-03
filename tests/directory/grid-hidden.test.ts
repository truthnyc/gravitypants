import { describe, expect, it } from "vitest";
import { gridHidden, mergeSettings } from "@/lib/directory/settings";

describe("hide reels until a search or filter", () => {
  it("is off by default, so the grid shows", () => {
    expect(gridHidden(mergeSettings({}), false)).toBe(false);
  });
  it("hides the grid when on and nothing is chosen", () => {
    expect(gridHidden({ hideGridUntilFilter: true }, false)).toBe(true);
  });
  it("shows the grid once a search or filter is chosen", () => {
    expect(gridHidden({ hideGridUntilFilter: true }, true)).toBe(false);
  });
});
