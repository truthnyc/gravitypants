import { describe, expect, it } from "vitest";
import { CAROUSEL_SPEED_DEFAULT, CAROUSEL_SPEED_MAX, CAROUSEL_SPEED_MIN, carouselSpeed } from "@/lib/site/homepage";

describe("Home carousel speed control", () => {
  it("keeps the existing 70 second loop as the default", () => {
    expect(CAROUSEL_SPEED_DEFAULT).toBe(70);
    expect(carouselSpeed(undefined)).toBe(70);
    expect(carouselSpeed("not a number")).toBe(70);
  });

  it("keeps a saved speed inside the slider range", () => {
    expect(carouselSpeed(20)).toBe(CAROUSEL_SPEED_MIN);
    expect(carouselSpeed(300)).toBe(CAROUSEL_SPEED_MAX);
    expect(carouselSpeed(5)).toBe(CAROUSEL_SPEED_MIN);
    expect(carouselSpeed(9999)).toBe(CAROUSEL_SPEED_MAX);
  });

  it("rounds a typed speed to whole seconds", () => {
    expect(carouselSpeed(45.6)).toBe(46);
    expect(carouselSpeed("120")).toBe(120);
  });
});
