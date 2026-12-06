import { describe, expect, it } from "vitest";
import { defaultGridLimit, directorySettingsSchema, mergeSettings } from "@/lib/directory/settings";

describe("Default reels under the carousel", () => {
  it("keeps normal paging for existing settings until a count is saved", () => {
    expect(defaultGridLimit(mergeSettings({}), false, false)).toBeNull();
  });
  it("uses the saved count only when no search or filter is active", () => {
    expect(defaultGridLimit(mergeSettings({ defaultGridCount: 6 }), false, false)).toBe(6);
    expect(defaultGridLimit(mergeSettings({ defaultGridCount: 6 }), true, false)).toBeNull();
  });
  it("Browse all bypasses the default count", () => {
    expect(defaultGridLimit(mergeSettings({ defaultGridCount: 6 }), false, true)).toBeNull();
  });
  it("accepts zero through 240, rejecting invalid counts", () => {
    const field = directorySettingsSchema.shape.defaultGridCount;
    expect(field.parse(0)).toBe(0);
    expect(field.parse(240)).toBe(240);
    expect(field.safeParse(-1).success).toBe(false);
    expect(field.safeParse(241).success).toBe(false);
    expect(field.safeParse(2.5).success).toBe(false);
  });
});