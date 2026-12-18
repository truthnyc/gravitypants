import { describe, expect, it } from "vitest";
import { TIPS, tipByName, tipFor } from "@/components/app-ui/tips";

describe("studio tooltips", () => {
  it("names the frame in the style scope text", () => {
    expect(tipFor("styleScope", { frame: 2 })).toMatchObject({ name: "Style applies to", text: "All frames, or only frame 2. Words always stay per frame." });
  });
  it("names the size a logo position is saved for", () => {
    expect(tipByName("Position on 9:16")).toMatchObject({ name: "Logo position", text: "Saved for this size: 9:16" });
  });
  it("explains extra export sizes and the export button", () => {
    expect(tipFor("alsoExport", { arg: "1:1" })).toMatchObject({ name: "Also export 1:1", text: "Adapted automatically from your main size." });
    expect(tipByName("Export 2 files")).toMatchObject({ name: "Export 2 files", text: "Makes the files. Uses one export." });
  });
  it("shows shortcuts for undo, play, the panel and frames", () => {
    expect(tipByName("Undo")?.keys?.[0]).toMatch(/Z$/);
    expect(tipByName("Play")?.keys).toEqual(["Space"]);
    expect(tipByName("Hide panel")).toMatchObject({ name: "Collapse panel", keys: ["\\"] });
    expect(tipFor("frameBlock", { arg: "3" })).toMatchObject({ name: "Frame 3", keys: ["←", "→"] });
  });
  it("gives every entry a name and a one-line explanation", () => {
    for (const key of Object.keys(TIPS) as (keyof typeof TIPS)[]) {
      const tip = tipFor(key, { frame: 1, size: "9:16", label: "Label", arg: "1" });
      expect(tip.name, key).not.toBe("");
      expect(tip.text ?? "", key).not.toMatch(/\n/);
      expect((tip.text ?? "").length, key).toBeGreaterThan(0);
    }
  });
});
