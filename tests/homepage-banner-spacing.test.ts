import { describe, expect, it } from "vitest";
import { DEFAULT_HERO, HERO_SPACE_DEFAULT, HERO_SPACE_MAX, HERO_SPACE_MIN, heroSpace } from "@/lib/site/homepage";

describe("Home banner spacing control", () => {
  it("keeps the banner's existing 32 px band as the default", () => {
    expect(HERO_SPACE_DEFAULT).toBe(32);
    expect(DEFAULT_HERO.spaceTop).toBe(32);
    expect(DEFAULT_HERO.spaceBottom).toBe(32);
  });

  it("keeps a saved space inside the supported range", () => {
    expect(heroSpace(0)).toBe(HERO_SPACE_MIN);
    expect(heroSpace(200)).toBe(HERO_SPACE_MAX);
    expect(heroSpace(-40)).toBe(HERO_SPACE_MIN);
    expect(heroSpace(9999)).toBe(HERO_SPACE_MAX);
  });

  it("falls back to the default when there is no stored number", () => {
    expect(heroSpace(undefined)).toBe(HERO_SPACE_DEFAULT);
    expect(heroSpace("not a number")).toBe(HERO_SPACE_DEFAULT);
  });

  it("rounds a typed space to whole pixels", () => {
    expect(heroSpace(48.4)).toBe(48);
    expect(heroSpace("64")).toBe(64);
  });
});
