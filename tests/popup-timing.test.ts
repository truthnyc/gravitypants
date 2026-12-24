import { describe, expect, it } from "vitest";
import { popupDue, scrollDepth } from "@/lib/site/popup-timing";

const desktop = { path: "/", finePointer: true, leaving: false };
const phone = { path: "/", finePointer: false, leaving: false };

describe("email popup timing", () => {
  it("stays closed on desktop at 25% and 50% of the page, however long the visit", () => {
    expect(popupDue({ ...desktop, depth: 0.25, seconds: 120 })).toBe(false);
    expect(popupDue({ ...desktop, depth: 0.5, seconds: 120 })).toBe(false);
  });

  it("opens on desktop at 65% only after 30 seconds", () => {
    expect(popupDue({ ...desktop, depth: 0.64, seconds: 300 })).toBe(false);
    expect(popupDue({ ...desktop, depth: 0.65, seconds: 29 })).toBe(false);
    expect(popupDue({ ...desktop, depth: 0.65, seconds: 30 })).toBe(true);
    expect(popupDue({ ...desktop, depth: 0, seconds: 30 })).toBe(false);
  });

  it("opens on desktop when the pointer leaves the page", () => {
    expect(popupDue({ ...desktop, depth: 0, seconds: 1, leaving: true })).toBe(true);
  });

  it("never opens on phones or coarse pointers, even at the bottom or on exit", () => {
    for (const depth of [0.25, 0.5, 0.65, 0.9, 1]) {
      expect(popupDue({ ...phone, depth, seconds: 300 })).toBe(false);
    }
    expect(popupDue({ ...phone, depth: 0.2, seconds: 2, leaving: true })).toBe(false);
  });

  it("never opens on Pricing or Sign up", () => {
    for (const path of ["/pricing", "/signup", "/signup/team"]) {
      expect(popupDue({ path, finePointer: true, depth: 1, seconds: 300, leaving: true })).toBe(false);
      expect(popupDue({ path, finePointer: false, depth: 1, seconds: 300, leaving: false })).toBe(false);
    }
  });

  it("measures depth against the scrollable distance", () => {
    expect(scrollDepth(0, 900, 8800)).toBe(0);
    expect(scrollDepth(3950, 900, 8800)).toBe(0.5);
    expect(scrollDepth(7900, 900, 8800)).toBe(1);
    expect(scrollDepth(0, 900, 700)).toBe(0);
  });
});
