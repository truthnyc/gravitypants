import { describe, expect, it } from "vitest";
import { applyDraftToDoc, cleanVariants, fitDraft, type DraftVariant } from "@/lib/stillframe/draft-reel";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { Format, Frame } from "@/lib/stillframe/types";

const SIZES: Format[] = ["9:16", "1:1"];
const frame = (i: number, text = "[Your headline]"): Frame => ({
  id: `f${i}`, project_id: "p", sort_order: i, duration_sec: 2.5,
  photo: { path: `w/photo/${i}.jpg`, fit: "fill", focus: { x: 0.3, y: 0.7 }, scale: 1.4 } as Frame["photo"],
  transition_in: { type: "fade", speed: "smooth" }, logo_visible: true,
  headline: { text, color: "#FFFFFF", size_px: 70, position: "center", animation: "rise", font_family: "Lora" },
  subline: { text: "", color: "#EEEEEE", size_px: 30 },
  format_overrides: { "1:1": { headline: { text, size_px: 50 } } },
});
const doc = (frames = [frame(0), frame(1), frame(2)]): EditorDoc => ({
  project: { id: "p", workspace_id: "w", name: "R", primary_format: "9:16", formats: SIZES, pace: "standard",
    logo: { path: null }, end_card: {}, is_template: false, deleted_at: null, thumbnail_url: null, created_at: "", updated_at: "" },
  frames,
});
const variant: DraftVariant = { name: "Story", frames: [
  { photo: 3, headline: "Wool for slow evenings", headline_short: "Slow evenings", subline: "Knit at home", position: "top-left" },
  { photo: 1, headline: "Soft from the start", headline_short: "Soft start", subline: "", position: "bottom-center" },
  { photo: 2, headline: "Yours to keep", headline_short: "Yours", subline: "", position: "top-right" },
] };

describe("draft this reel", () => {
  it("drops banned words and invented prices or discounts", () => {
    const raw = { variants: [{ name: "A", frames: [
      { photo: 1, headline: "Cheap cozy knits", headline_short: "Cozy knits", subline: "Now 20% off", position: "top-left" },
      { photo: 2, headline: "Only $40 today", headline_short: "Warm wool", subline: "Big summer sale", position: "nowhere" },
    ] }] };
    const [v] = cleanVariants(raw, 2, ["cheap"], []);
    const all = v!.frames.flatMap((f) => [f.headline, f.headline_short, f.subline]).join(" ").toLowerCase();
    expect(all).not.toContain("cheap");
    expect(all).not.toMatch(/\$|%|sale/);
    expect(v!.frames[1]!.position).toBeNull();
    expect(v!.frames[1]!.headline).toBe("Warm wool");
    expect(v!.frames[0]!.headline).toBe("Cozy knits");
  });

  it("keeps a price the user already wrote", () => {
    const [v] = cleanVariants({ variants: [{ name: "A", frames: [{ photo: 1, headline: "From $40", headline_short: "", subline: "", position: "center" }] }] }, 1, [], ["From $40"]);
    expect(v!.frames[0]!.headline).toBe("From $40");
  });

  it("reorders photos, sets text and position at every size, never touches framing or style", () => {
    const before = doc();
    const out = applyDraftToDoc(before, variant, { replaceText: false });
    expect(out.frames.map((f) => f.id)).toEqual(["f2", "f0", "f1"]);
    expect(out.frames.map((f) => f.sort_order)).toEqual([0, 1, 2]);
    const first = out.frames[0]!;
    expect(first.headline?.text).toBe("Wool for slow evenings");
    expect(first.headline?.position).toBe("top-left");
    expect(first.format_overrides?.["1:1"]?.headline?.text).toBe("Wool for slow evenings");
    expect(first.format_overrides?.["1:1"]?.headline?.position).toBe("top-left");
    expect(first.subline?.text).toBe("Knit at home");
    expect(first.photo).toEqual(before.frames[2]!.photo);
    expect(first.headline?.animation).toBe("rise");
    expect(first.headline?.font_family).toBe("Lora");
    expect(first.transition_in).toEqual(before.frames[2]!.transition_in);
  });

  it("keeps text the user wrote unless Replace my text is ticked", () => {
    const d = doc([frame(0, "Hand dyed in Maine"), frame(1), frame(2)]);
    const kept = applyDraftToDoc(d, variant, { replaceText: false }).frames.find((f) => f.id === "f0")!;
    expect(kept.headline?.text).toBe("Hand dyed in Maine");
    expect(kept.format_overrides?.["1:1"]?.headline?.text).toBe("Hand dyed in Maine");
    const replaced = applyDraftToDoc(d, variant, { replaceText: true }).frames.find((f) => f.id === "f0")!;
    expect(replaced.headline?.text).toBe("Soft from the start");
  });

  it("shortens, then empties text that doesn't fit at some size", () => {
    const d = doc();
    // Pretend lines over 15 characters don't fit, and any subline doesn't fit either.
    const check = (x: EditorDoc) => x.frames.flatMap((f, i) => ((f.headline?.text ?? "").length > 15 || (f.subline?.text ?? "") ? [i] : []));
    const r = fitDraft(d, variant, { replaceText: false }, check)!;
    const first = r.doc.frames[0]!;
    expect(first.headline?.text).toBe("Slow evenings");
    expect(first.subline?.text).toBe("");
    expect(check(r.doc)).toEqual([]);
  });

  it("drops a variant when nothing fits", () => {
    expect(fitDraft(doc(), variant, { replaceText: false }, (x) => x.frames.map((_, i) => i).filter((i) => !!x.frames[i]!.headline?.text && !x.frames[i]!.headline!.text!.startsWith("[")))).toBeNull();
  });
});
