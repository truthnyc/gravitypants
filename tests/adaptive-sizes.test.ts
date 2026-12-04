import { describe, expect, it } from "vitest";
import { adaptFactor, formatMode, projectForFormat, REEL_FORMATS, resolveFrameData, patchTextForFormat } from "@/lib/stillframe/format-settings";
import { customizeFormat, refitForMainSize, resetFormatToAuto } from "@/lib/stillframe/main-size";
import { layoutProblems, resolveDoc, resolveFrame } from "@/render/renderFrame";
import { FORMAT_SIZE } from "@/render/formats";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { Format, Frame, Project } from "@/lib/stillframe/types";

/** Canvas stand-in: each glyph is 0.55em wide. */
function fakeCtx() {
  let px = 10;
  return {
    set font(v: string) { px = Number(/(\d+(?:\.\d+)?)px/.exec(v)?.[1] ?? 10); },
    get font() { return `${px}px x`; },
    measureText: (t: string) => ({ width: t.length * px * 0.55 }),
  } as unknown as CanvasRenderingContext2D;
}
const logoImg = { naturalWidth: 400, naturalHeight: 200 } as HTMLImageElement;
const photoImg = { naturalWidth: 3000, naturalHeight: 2000 } as HTMLImageElement;
const images = new Map<string, HTMLImageElement>([["logo.png", logoImg], ["photo.jpg", photoImg]]);

const frame: Frame = {
  id: "f1", project_id: "p", sort_order: 0, duration_sec: 2.5, logo_visible: true,
  photo: { path: "photo.jpg", fit: "fill", scale: 120, offset_x: 10, offset_y: 0 },
  transition_in: { type: "fade" },
  headline: { text: "Autumn boots", size_px: 96, position: "center", animation: "rise" },
  subline: { text: "Hand stitched leather", size_px: 44, keep_under_headline: true, animation: "fade" },
};
const docFor = (main: Format, custom: Format[] = []): EditorDoc => ({
  project: { id: "p", workspace_id: "w", name: "Ad", primary_format: main, formats: [main], custom_formats: custom, pace: "standard",
    logo: { path: "logo.png", size_pct: 16, positions: { [main]: "top-right" } }, end_card: {}, is_template: false,
    deleted_at: null, thumbnail_url: null, created_at: "", updated_at: "" } as Project,
  frames: [frame],
});
const ctx = fakeCtx();
const at = (d: EditorDoc, f: Format) => resolveFrame(ctx, d.project, d.frames, 0, f, FORMAT_SIZE[f].width, FORMAT_SIZE[f].height, images);

describe("auto-adapted sizes", () => {
  it("unit rule: 16:9 text and logo are 0.5625× of a 9:16 main, 5:4 is 0.8×", () => {
    expect(adaptFactor("9:16", "16:9")).toBeCloseTo(0.5625);
    expect(adaptFactor("9:16", "5:4")).toBeCloseTo(0.8);
    const d = docFor("9:16");
    expect(resolveFrameData(d.project, frame, "16:9").headline?.size_px).toBeCloseTo(96 * 0.5625);
    expect(projectForFormat(d.project, "16:9").logo.size_pct).toBeCloseTo(16 * 0.5625);
    expect(resolveFrameData(d.project, frame, "4:5").subline?.size_px).toBe(44);
  });

  it("main size resolves exactly as its own settings (unchanged)", () => {
    const d = docFor("4:5");
    expect(resolveFrameData(d.project, frame, "4:5")).toEqual(resolveFrameData({ primary_format: "4:5" }, frame, "4:5"));
    expect(at(d, "4:5").frame?.photo).toEqual(frame.photo);
  });

  for (const main of REEL_FORMATS) for (const target of REEL_FORMATS.filter((f) => f !== main)) {
    it(`${main} → ${target}: nothing cut off or overlapping`, () => {
      const d = docFor(main);
      expect(formatMode(d.project, target)).toBe("auto");
      const r = at(d, target);
      const { width: W, height: H } = FORMAT_SIZE[target];
      expect(layoutProblems(r.layout, r.frame, target, W, H)).toEqual([]);
      const k = adaptFactor(main, target);
      // scaled by the unit rule (the fit pass may shrink to no less than 80%)
      expect(r.frame!.headline!.size_px! / (96 * k)).toBeGreaterThanOrEqual(0.8 - 1e-9);
      expect(r.frame!.headline!.size_px! / (96 * k)).toBeLessThanOrEqual(1 + 1e-9);
      expect(r.project.logo.size_pct! / (16 * k)).toBeGreaterThanOrEqual(0.8 - 1e-9);
    });
  }

  it("keeps the photo subject centred and the photo covering the frame", () => {
    const r = at(docFor("9:16"), "16:9");
    const p = r.frame!.photo;
    expect(p.scale).toBe(120);
    const sc = Math.max(1920 / 3000, 1080 / 2000) * 1.2;
    expect(Math.abs((p.offset_x! / 100) * 1920)).toBeLessThanOrEqual((3000 * sc - 1920) / 2 + 0.01);
  });

  it("editing the main size moves Auto sizes but not Custom ones", () => {
    const d = docFor("9:16", ["1:1"]);
    const edited = { ...d, frames: [patchTextForFormat(frame, "9:16", "headline", { text: "New words", size_px: 120 })] };
    expect(resolveFrameData(edited.project, edited.frames[0]!, "16:9").headline?.text).toBe("New words");
    expect(resolveFrameData(edited.project, edited.frames[0]!, "1:1").headline?.text).toBe("Autumn boots");
  });

  it("Customize snapshots the adapted look; Reset to auto restores derivation", () => {
    const d = docFor("9:16");
    const before = at(d, "16:9");
    const custom = customizeFormat(d, "16:9", images, ctx);
    expect(formatMode(custom.project, "16:9")).toBe("custom");
    const after = at(custom, "16:9");
    expect(after.layout.headline).toEqual(before.layout.headline);
    expect(after.layout.logo).toEqual(before.layout.logo);
    expect(after.frame?.photo.offset_x).toBeCloseTo(before.frame!.photo.offset_x!);
    const reset = resetFormatToAuto(custom, "16:9");
    expect(formatMode(reset.project, "16:9")).toBe("auto");
    expect(reset.frames[0]!.format_overrides?.["16:9"]).toBeUndefined();
    expect(at(reset, "16:9").layout).toEqual(before.layout);
  });

  it("Make main size keeps the new main looking identical and others become Auto", () => {
    const d = docFor("9:16", ["1:1"]);
    const before = at(d, "16:9");
    const next = refitForMainSize(d, "16:9", null, images, ctx);
    expect(next.project.primary_format).toBe("16:9");
    expect(next.project.formats).toEqual(["9:16", "16:9"]);
    expect(formatMode(next.project, "9:16")).toBe("auto");
    expect(formatMode(next.project, "1:1")).toBe("custom");
    const after = at(next, "16:9");
    expect(after.layout.headline).toEqual(before.layout.headline);
    expect(after.layout.logo).toEqual(before.layout.logo);
  });

  it("export resolves sizes the same way as the preview", () => {
    const d = docFor("9:16");
    const exportDoc = resolveDoc(d, "1:1", images, ctx);
    const preview = resolveFrame(ctx, d.project, d.frames, 0, "1:1", 540, 540, images);
    expect(exportDoc.perFrame[0]!.frame).toEqual(preview.frame);
  });

  it("old ads without the field keep each size's own settings", () => {
    expect(formatMode({ primary_format: "9:16" }, "16:9")).toBe("custom");
  });
});
