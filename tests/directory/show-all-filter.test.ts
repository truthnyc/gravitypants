import { describe, expect, it } from "vitest";
import { showAllChecked } from "../../src/components/directory/FilterBar";

describe("Directory Show all selection", () => {
  it("is not ticked by default", () => {
    expect(showAllChecked(0, false)).toBe(false);
  });
  it("is ticked after choosing Show all while nothing in that filter is picked", () => {
    expect(showAllChecked(0, true)).toBe(true);
  });
  it("unticks once an option in that filter is picked", () => {
    expect(showAllChecked(2, true)).toBe(false);
  });
});
