import { describe, expect, it } from "vitest";
import { mobileHeaderHidden } from "@/lib/site/mobile-header";

const base = { y: 500, previousY: 400, pageHeight: 10000, viewportHeight: 844, hidden: false, mobile: true, pinned: false };
describe("public mobile header", () => {
  it("hides when scrolling down", () => expect(mobileHeaderHidden(base)).toBe(true));
  it("reveals when scrolling up", () => expect(mobileHeaderHidden({ ...base, previousY: 600, hidden: true })).toBe(false));
  it("shows at the top", () => expect(mobileHeaderHidden({ ...base, y: 20, previousY: 0, hidden: true })).toBe(false));
  it("shows near the bottom", () => expect(mobileHeaderHidden({ ...base, y: 9100, previousY: 9000, hidden: true })).toBe(false));
  it("stays visible during menu or keyboard use", () => expect(mobileHeaderHidden({ ...base, pinned: true })).toBe(false));
  it("never hides on desktop", () => expect(mobileHeaderHidden({ ...base, mobile: false })).toBe(false));
  it("ignores tiny scroll reversals", () => expect(mobileHeaderHidden({ ...base, y: 405, hidden: true })).toBe(true));
});