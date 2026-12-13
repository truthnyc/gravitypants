import { describe, expect, it } from "vitest";
import { applyKitToDoc, hasReelLogoOverride, needsKitRepair, useKitLogoInDoc } from "../src/lib/stillframe/apply-kit";
import { frameForFormat, ownProjectForFormat, REEL_FORMATS } from "../src/lib/stillframe/format-settings";
import type { EditorDoc } from "../src/lib/stillframe/data";
import type { Frame, NamedBrandKit, Project } from "../src/lib/stillframe/types";

const kit: NamedBrandKit = { id: "pou-nou", workspace_id: "w", name: "Pou Nou", logo_url: "pou-dark.svg", logo_dark_url: "pou-light.png",
  headline_font: "Tiro Devanagari Marathi", subline_font: "Noto Sans Devanagari", colors: [], is_default: false, created_by: null, updated_at: "new" };
const frame: Frame = { id: "f", project_id: "p", sort_order: 0, duration_sec: 2.5, photo: { path: "photo.jpg" },
  headline: { text: "Bag", font_family: "Old headline", size_px: 108 }, subline: { text: "Pou Nou", font_family: "Old subline" },
  transition_in: { type: "fade", speed: "smooth" }, logo_visible: true,
  format_overrides: Object.fromEntries(REEL_FORMATS.map((f) => [f, { headline: { font_family: "Old headline", size_px: 72, color: "red", position: "top-left" },
    subline: { font_family: "Old subline", size_px: 36, position: "bottom-right" }, photo: { scale: 90 } }])) };
const project: Project = { id: "p", workspace_id: "w", name: "Ciutadella Bag", primary_format: "1:1", formats: REEL_FORMATS,
  custom_formats: REEL_FORMATS, brand_kit_id: "old", pace: "standard", logo: { path: "purl-dark.svg", dark_path: "purl-dark.svg", light_path: "purl-light.png",
    positions: { "1:1": "top-center" }, format_overrides: Object.fromEntries(REEL_FORMATS.map((f) => [f, { path: "purl-dark.svg", dark_path: "purl-dark.svg", light_path: "purl-light.png", size_pct: 25, opacity: "soft", version: "dark" }])) },
  end_card: {}, is_template: false, deleted_at: null, thumbnail_url: null, created_at: "", updated_at: "" };
const doc: EditorDoc = { project, frames: [frame] };

describe("kit application across every reel size", () => {
  it("changes logo and fonts at all five sizes without changing layout, colors or photos", () => {
    const next = applyKitToDoc(doc, kit);
    expect(next.project.brand_kit_id).toBe("pou-nou");
    for (const format of REEL_FORMATS) {
      expect(ownProjectForFormat(next.project, format).logo).toMatchObject({ path: "pou-dark.svg", dark_path: "pou-dark.svg", light_path: "pou-light.png", size_pct: 25, opacity: "soft", version: "dark" });
      const nextFrame = next.frames[0];
      if (!nextFrame) throw new Error("Missing frame");
      expect(frameForFormat(nextFrame, format).headline).toMatchObject({ font_family: "Tiro Devanagari Marathi", size_px: 72, color: "red", position: "top-left" });
      expect(frameForFormat(nextFrame, format).subline).toMatchObject({ font_family: "Noto Sans Devanagari", size_px: 36, position: "bottom-right" });
      expect(frameForFormat(nextFrame, format).photo.scale).toBe(90);
    }
    expect(next.project.logo.positions).toEqual(project.logo.positions);
    expect(next.frames[0]?.duration_sec).toBe(2.5);
  });
  it("keeps reel-level dark and light replacements at every size", () => {
    const own = { ...doc, project: { ...project, logo: { ...project.logo, override_dark_path: "own-dark.svg", override_light_path: "own-light.svg" } } };
    const next = applyKitToDoc(own, kit);
    for (const format of REEL_FORMATS) expect(ownProjectForFormat(next.project, format).logo).toMatchObject({ path: "own-dark.svg", dark_path: "own-dark.svg", light_path: "own-light.svg" });
    expect(hasReelLogoOverride(next)).toBe(true);
    expect(needsKitRepair(own, kit)).toBe(false);
  });
  it("keeps a replacement stored in one size and does not auto-repair it", () => {
    const own = { ...doc, project: { ...project, logo: { ...project.logo, format_overrides: { "1:1": { override_dark_path: "own.svg", path: "own.svg" } } } } };
    expect(ownProjectForFormat(applyKitToDoc(own, kit).project, "1:1").logo.path).toBe("own.svg");
    expect(needsKitRepair(own, kit)).toBe(false);
  });
  it("preserves current fonts when the kit omits either family", () => {
    const next = applyKitToDoc(doc, { ...kit, headline_font: null, subline_font: null });
    expect(next.frames).toEqual(doc.frames);
  });
  it("keeps hidden text null and updates override-only text", () => {
    const input = { ...doc, frames: [{ ...frame, headline: null, subline: null, format_overrides: { "1:1": { headline: { text: "Square only" }, subline: null } } }] };
    const next = applyKitToDoc(input, kit);
    expect(next.frames[0]?.headline).toBeNull();
    expect(next.frames[0]?.format_overrides?.["1:1"]?.headline?.font_family).toBe("Tiro Devanagari Marathi");
    expect(next.frames[0]?.format_overrides?.["1:1"]?.subline).toBeNull();
  });
  it("detects stale overrides even with a matching kit stamp and repairs idempotently", () => {
    const stale = { ...doc, project: { ...project, brand_kit_id: kit.id, logo: { ...project.logo, kit_stamp: kit.updated_at } } };
    expect(needsKitRepair(stale, kit)).toBe(true);
    const next = applyKitToDoc(stale, kit);
    expect(needsKitRepair(next, kit)).toBe(false);
    expect(applyKitToDoc(next, kit)).toEqual(next);
  });
  it("leaves the previous complete document intact for one-step undo", () => {
    const before = structuredClone(doc);
    const next = applyKitToDoc(doc, kit);
    expect(doc).toEqual(before);
    expect(next.project.brand_kit_id).not.toBe(before.project.brand_kit_id);
    expect(next.frames[0]?.format_overrides?.["1:1"]?.headline?.font_family).not.toBe(before.frames[0]?.format_overrides?.["1:1"]?.headline?.font_family);
  });
  it("Use the kit logo clears all replacements without altering text or placement", () => {
    const own = { ...doc, project: { ...project, logo: { ...project.logo, override_dark_path: "own.svg", format_overrides: { "1:1": { override_light_path: "own-light.svg", size_pct: 25 } } } } };
    const next = useKitLogoInDoc(own, kit);
    expect(hasReelLogoOverride(next)).toBe(false);
    expect(ownProjectForFormat(next.project, "1:1").logo).toMatchObject({ path: "pou-dark.svg", light_path: "pou-light.png", size_pct: 25 });
    expect(next.frames).toBe(own.frames);
  });
});