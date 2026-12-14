import { describe, it, expect } from "vitest";
import { setFrameText, rawTextAt } from "@/lib/stillframe/frame-text";
import { patchTextForFormat, frameForFormat } from "@/lib/stillframe/format-settings";

describe("editor typing path", () => {
  it("custom extra size following the main words keeps following after a style patch", () => {
    const f: any = { headline: { text: "Old words" }, format_overrides: { "1:1": { headline: { size_px: 40 } }, "9:16": { headline: { size_px: 50 } } } };
    const prev = rawTextAt(f, "1:1", "headline");
    const cur = { ...frameForFormat(f, "1:1").headline, text: prev ?? "" };
    let next = patchTextForFormat(f, "1:1", "headline", cur as any);
    next = setFrameText(next, "1:1", "1:1", "headline", "New words", ["1:1", "9:16"]);
    expect(rawTextAt(next, "1:1", "headline")).toBe("New words");
    expect(rawTextAt(next, "9:16", "headline")).toBe("New words");
    expect(next.headline.text).toBe("New words");
  });
});
