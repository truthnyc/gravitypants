import { describe, expect, it } from "vitest";
import { applyKitToDoc } from "@/lib/stillframe/apply-kit";
import { applyKitStyleToDoc, dropBanned, hasBrandTextStyle, kitSizePx, kitSwatches } from "@/lib/stillframe/kit-style";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { Format, Frame, NamedBrandKit } from "@/lib/stillframe/types";

const SIZES: Format[] = ["9:16", "4:5", "1:1", "5:4", "16:9"];
const kit = (extra: Partial<NamedBrandKit> = {}): NamedBrandKit => ({
  id: "k", workspace_id: "w", name: "Pou Nou", logo_url: "w/logo.png", logo_dark_url: null, colors: ["#112233"],
  headline_font: "Lora", subline_font: null, is_default: false, created_by: null, updated_at: "2026-12-13", ...extra,
});
const frame = (i: number): Frame => ({
  id: `f${i}`, project_id: "p", sort_order: i, duration_sec: 2.5, photo: { path: "w/photo/a.jpg" },
  transition_in: { type: "cut", speed: "smooth" }, logo_visible: true,
  headline: { text: "Made by hand", color: "#FFFFFF", size_px: 70, position: "center", animation: "fade" },
  subline: { text: "In Barcelona", color: "#EEEEEE", size_px: 30 },
  format_overrides: Object.fromEntries(SIZES.slice(1).map((f) => [f, {
    headline: { text: `Head ${f}`, color: "#ABCDEF", size_px: 50 }, subline: { text: `Sub ${f}`, color: "#FEDCBA" } }])),
});
const doc = (): EditorDoc => ({
  project: { id: "p", workspace_id: "w", name: "R", primary_format: "9:16", formats: SIZES, pace: "standard",
    logo: { path: null }, end_card: {}, is_template: false, deleted_at: null, thumbnail_url: null, created_at: "", updated_at: "" },
  frames: [frame(0), frame(1)],
});

describe("kit style", () => {
  it('counts either saved font as a text style without requiring additional settings', () => {
    expect(hasBrandTextStyle(kit({ style: null }))).toBe(true);
    expect(hasBrandTextStyle(kit({ headline_font: null, subline_font: 'Inter', style: null }))).toBe(true);
    expect(hasBrandTextStyle(kit({ headline_font: ' ', subline_font: null, style: {} }))).toBe(false);
    expect(hasBrandTextStyle(kit({ headline_font: null, style: { headline: { weight: 700 } } }))).toBe(true);
    expect(hasBrandTextStyle(null)).toBe(false);
  });
  it("a kit with no new fields changes nothing", () => {
    const d = doc();
    expect(applyKitStyleToDoc(d, kit())).toBe(d);
    expect(applyKitStyleToDoc(d, kit({ style: {}, voice: null }))).toBe(d);
    expect(applyKitToDoc(d, kit({ style: null }))).toEqual(applyKitToDoc(d, kit()));
    expect(kitSwatches(kit())).toBeNull();
  });

  it("applies the kit style to a new reel at every size, keeping text and colours", () => {
    const styled = kit({ style: {
      headline: { weight: 700, size: "l", all_caps: true, letter_spacing: 10, align: "left", animation: "rise" },
      subline: { size: "s" }, positions: { "9:16": "top-left", "1:1": "bottom-right", "16:9": "center-left" },
      subline_with_headline: true, pace: "fast", transition: "fade",
    } });
    const out = applyKitStyleToDoc(doc(), styled);
    expect(out.project.pace).toBe("fast");
    expect(out.frames[1]!.transition_in.type).toBe("fade");
    expect(out.frames[0]!.transition_in.type).toBe("cut");
    const f = out.frames[0]!;
    expect(f.headline).toMatchObject({ text: "Made by hand", color: "#FFFFFF", font_weight: 700, all_caps: true, letter_spacing: 10, align: "left", animation: "rise", position: "top-left", size_px: kitSizePx("headline", "l", "9:16") });
    expect(f.subline).toMatchObject({ keep_under_headline: true, size_px: kitSizePx("subline", "s", "9:16") });
    for (const size of SIZES.slice(1)) {
      const own = f.format_overrides![size]!;
      expect(own.headline).toMatchObject({ text: `Head ${size}`, color: "#ABCDEF", font_weight: 700, all_caps: true, size_px: kitSizePx("headline", "l", size) });
      expect(own.subline).toMatchObject({ text: `Sub ${size}`, color: "#FEDCBA", keep_under_headline: true });
    }
    expect(f.format_overrides!["1:1"]!.headline!.position).toBe("bottom-right");
    expect(f.format_overrides!["4:5"]!.headline!.position).toBeUndefined();
    // Large headline = 10% of the shorter side: 108px on a 1080-wide square, 61px on 16:9 (1080 px reference width).
    expect(kitSizePx("headline", "l", "1:1")).toBe(108);
    expect(kitSizePx("headline", "l", "16:9")).toBe(61);
  });

  it("limits swatches to kit colours plus chosen white/black", () => {
    expect(kitSwatches(kit({ style: { colors_allowed: true, include_white: true } }))).toEqual(["#112233", "#FFFFFF"]);
  });

  it("never returns suggestions containing banned words", () => {
    const options = ["Cheap thrills await", "Quietly made", "Unbeatable CHEAP-ish prices", "Crème de la crème", "Cheapest yet"];
    expect(dropBanned(options, ["cheap", "creme"])).toEqual(["Quietly made", "Cheapest yet"]);
    expect(dropBanned(options, ["de la"])).toEqual(["Cheap thrills await", "Quietly made", "Unbeatable CHEAP-ish prices", "Cheapest yet"]);
    expect(dropBanned(options, [])).toEqual(options);
  });
});

describe("kit style on template reels", () => {
  const styledKit = kit({ style: {
    headline: { weight: 700, size: "l", align: "left", animation: "rise" },
    subline: { size: "s", animation: "fade" }, positions: { "9:16": "top-left" }, pace: "fast", transition: "fade",
  } });

  it("keeps the template's layout and fills only what it leaves unset", () => {
    const out = applyKitStyleToDoc(doc(), styledKit, "fill");
    const h = out.frames[0]!.headline!;
    expect(h.size_px).toBe(70);          // template size wins
    expect(h.position).toBe("center");   // template position wins
    expect(h.animation).toBe("fade");    // template animation wins
    expect(h.align).toBe("left");        // unset in template -> kit
    expect(h.font_weight).toBe(700);
    expect(out.frames[0]!.subline!.animation).toBe("fade"); // unset -> kit
    expect(out.frames[1]!.transition_in.type).toBe("cut");  // template transition wins
    expect(out.project.pace).toBe("standard");              // template pace wins
    expect(out.frames[0]!.format_overrides!["1:1"]!.headline!.size_px).toBe(50);
  });

  it("explicit Apply style still overrides the template", () => {
    const out = applyKitStyleToDoc(doc(), styledKit);
    expect(out.frames[0]!.headline!.position).toBe("top-left");
    expect(out.frames[0]!.headline!.animation).toBe("rise");
    expect(out.project.pace).toBe("fast");
  });
});
