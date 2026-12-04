import { describe, expect, it } from "vitest";
import { showAllChecked } from "../../src/components/directory/FilterBar";

describe("Directory Show all selection", () => {
  it("is ticked only when no options in that filter are picked", () => {
    expect(showAllChecked(0)).toBe(true);
    expect(showAllChecked(1)).toBe(false);
    expect(showAllChecked(3)).toBe(false);
  });
});
