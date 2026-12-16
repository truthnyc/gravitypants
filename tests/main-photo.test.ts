import { describe, expect, it } from "vitest";
import { mainPhoto } from "@/lib/stillframe/main-photo";

describe("slide photo at the main size", () => {
  it("shows the main size's own photo, not the base photo", () => {
    const frame = { photo: { path: "ws/photo/base.webp", movement: "zoom-in" }, format_overrides: { "4:5": { photo: { path: "ws/photo/own.webp" } }, "16:9": { photo: { path: "ws/photo/wide.webp" } } } };
    const p = mainPhoto(frame, "4:5");
    expect(p.path).toBe("ws/photo/own.webp");
    expect(p.movement).toBe("zoom-in");
  });
  it("keeps the base photo when the main size has none of its own", () => {
    expect(mainPhoto({ photo: { path: "ws/photo/base.webp" }, format_overrides: { "9:16": { photo: { path: "ws/photo/tall.webp" } } } }, "4:5").path).toBe("ws/photo/base.webp");
    expect(mainPhoto({ photo: { path: "ws/photo/base.webp" } }, "1:1").path).toBe("ws/photo/base.webp");
  });
});
