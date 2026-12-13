import { describe, expect, it, vi } from "vitest";
import { frameWords, setFrameText, stripHiddenPlaceholders, syncBaseText, textAt, type TextFrame } from "@/lib/stillframe/frame-text";
import { applyDraftToDoc, cleanVariants, fitDraft, type DraftVariant } from "@/lib/stillframe/draft-reel";
import { placeholderIssues } from "@/lib/stillframe/placeholder-text";
import { itemsFromFrames } from "@/lib/shopify/reel-build";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { Frame } from "@/lib/stillframe/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mcp = vi.hoisted(() => ({ db: null as any }));
vi.mock("@/lib/mcp/supabase", () => ({ supabaseForUser: () => mcp.db }));

const SIZES = ["9:16", "1:1"];
const MAIN = "1:1";
// Shape of ad d561ba49 before the repair: main 1:1, 9:16 custom with its own words.
const reelFrame = (): Frame => ({
  id: "f1", project_id: "p", sort_order: 0, duration_sec: 2.5, photo: { path: "w/photo/1.jpg" } as Frame["photo"],
  transition_in: { type: "cut", speed: "smooth" }, logo_visible: true,
  headline: { text: "[Your headline]", size_px: 108 },
  subline: { animation: "fade" } as Frame["subline"],
  format_overrides: {
    "1:1": { headline: { text: "Your day, a little bluer", size_px: 57 }, subline: { text: "" } },
    "9:16": { headline: { text: "bag" }, subline: { text: "fhjfh" } },
  },
});
const shown = (f: TextFrame) => Object.fromEntries(["9:16", "4:5", "1:1", "5:4", "16:9"].map((s) => [s, frameWords(f, s)]));

describe("one source of truth for words", () => {
  it("reader: a size's own words win, otherwise the base; placeholders read as empty", () => {
    const f = reelFrame();
    expect(frameWords(f, "1:1")).toEqual({ headline: "Your day, a little bluer", subline: "" });
    expect(frameWords(f, "9:16")).toEqual({ headline: "bag", subline: "fhjfh" });
    expect(textAt(f, "4:5", "headline")).toBe("");
  });

  it("writer at the main size: base and main match, sizes sharing the words follow, own words stay", () => {
    const f: Frame = { ...reelFrame(), format_overrides: { ...reelFrame().format_overrides, "4:5": { headline: { text: "Your day, a little bluer" } } } };
    const next = setFrameText(f, MAIN, MAIN, "headline", "New words", ["9:16", "4:5", "1:1"]);
    expect(next.headline?.text).toBe("New words");
    expect(textAt(next, "1:1", "headline")).toBe("New words");
    expect(textAt(next, "4:5", "headline")).toBe("New words");
    expect(textAt(next, "9:16", "headline")).toBe("bag");
  });

  it("writer at another size gives only that size its own words", () => {
    const next = setFrameText(reelFrame(), MAIN, "9:16", "headline", "Tote", SIZES);
    expect(textAt(next, "9:16", "headline")).toBe("Tote");
    expect(textAt(next, "1:1", "headline")).toBe("Your day, a little bluer");
  });

  it("repair: base equals the main size and no size changes what it shows", () => {
    const f = reelFrame();
    const before = shown(f);
    const fixed = stripHiddenPlaceholders(syncBaseText(f, MAIN, SIZES), MAIN, SIZES);
    expect(fixed.headline?.text).toBe("Your day, a little bluer");
    expect(frameWords(fixed, "9:16")).toEqual(before["9:16"]);
    expect(frameWords(fixed, "1:1")).toEqual(before["1:1"]);
  });

  it("a stored placeholder is cleared only when no size shows it", () => {
    const hidden: TextFrame = { headline: { text: "[Your headline]" }, format_overrides: { "9:16": { headline: { text: "Real" } } } };
    expect(stripHiddenPlaceholders(hidden, "9:16", ["9:16"]).headline?.text).toBe("");
    const visible: TextFrame = { headline: { text: "[Your headline]" }, format_overrides: {} };
    expect(stripHiddenPlaceholders(visible, "9:16", ["9:16"]).headline?.text).toBe("[Your headline]");
  });

  it("placeholder check reads through the same resolver", () => {
    expect(placeholderIssues([reelFrame()], SIZES)).toEqual([]);
    expect(placeholderIssues([{ headline: { text: "[Your text]" } }], ["9:16"])).toEqual([{ photo: 1, panel: "headline", format: "9:16" }]);
  });

  it("Shopify rebuilds keep the main size's words", () => {
    expect(itemsFromFrames([reelFrame()], "1:1")[0]).toMatchObject({ headline: "Your day, a little bluer", subline: null });
  });
});

const doc = (frames: Frame[]): EditorDoc => ({
  project: { id: "p", workspace_id: "w", name: "R", primary_format: "1:1", formats: ["9:16", "1:1"], pace: "standard",
    logo: { path: null }, end_card: {}, is_template: false, deleted_at: null, thumbnail_url: null, created_at: "", updated_at: "" } as EditorDoc["project"],
  frames,
});

describe("Draft this reel writes both lines through the shared writer", () => {
  it("saved headline and subline match what the main size shows, custom sizes keep their words", () => {
    const f = { ...reelFrame(), format_overrides: { ...reelFrame().format_overrides, "1:1": { headline: { text: "" } } } };
    const v: DraftVariant = { name: "A", frames: [{ photo: 1, headline: "Carry sunshine", headline_short: "Sunshine", subline: "Light enough for every day", position: "center" }] };
    const out = applyDraftToDoc(doc([f]), v, { replaceText: false }).frames[0]!;
    expect(out.headline?.text).toBe("Carry sunshine");
    expect(out.subline?.text).toBe("Light enough for every day");
    expect(frameWords(out, "1:1")).toEqual({ headline: "Carry sunshine", subline: "Light enough for every day" });
    expect(textAt(out, "9:16", "headline")).toBe("bag");
  });

  it("keeps subline_short and fills a subline from it when needed", () => {
    const raw = { variants: [{ name: "A", frames: [{ photo: 1, headline: "Soft wool", headline_short: "Soft", subline: "", subline_short: "Made for evenings", position: "top-left" }] }] };
    expect(cleanVariants(raw, 1, null, [])[0]!.frames[0]).toMatchObject({ subline: "Made for evenings", subline_short: "Made for evenings" });
  });

  it("fit repair shortens a subline before dropping it, and lists photos that lost one", () => {
    const f = { ...reelFrame(), format_overrides: {} };
    const v: DraftVariant = { name: "A", frames: [{ photo: 1, headline: "Carry", headline_short: "", subline: "Light enough for every single day", subline_short: "Light every day", position: null }] };
    const short = fitDraft(doc([f]), v, { replaceText: true }, (d) => ((d.frames[0]?.subline?.text ?? "").split(" ").length > 3 ? [0] : []));
    expect(short?.variant.frames[0]?.subline).toBe("Light every day");
    expect(short?.variant.sublinesDropped).toEqual([]);
    const dropped = fitDraft(doc([f]), v, { replaceText: true }, (d) => (d.frames[0]?.subline?.text ? [0] : []));
    expect(dropped?.variant.frames[0]?.subline).toBe("");
    expect(dropped?.variant.sublinesDropped).toEqual([1]);
  });
});

describe("assistant tools use the shared reader and writer", () => {
  const rows: Record<string, unknown> = {};
  const db = {
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      const chain = () => q;
      Object.assign(q, {
        select: chain, eq: chain, order: () => Promise.resolve({ data: [{ id: "f1", sort_order: 0, ...reelFrameRow() }], error: null }),
        maybeSingle: () => Promise.resolve({ data: table === "projects" ? { primary_format: "1:1", formats: ["9:16", "1:1"] } : { ...reelFrameRow(), project_id: "p" }, error: null }),
        update: (patch: unknown) => { rows["update"] = patch; return { eq: () => ({ select: () => Promise.resolve({ data: [{ id: "f1" }], error: null }) }) }; },
      });
      return q;
    },
  };
  function reelFrameRow() { const f = reelFrame(); return { headline: f.headline, subline: f.subline, format_overrides: f.format_overrides }; }
  mcp.db = db;

  it("list_ad_copy returns the main size's words and lists sizes that differ", async () => {
    const tool = (await import("@/lib/mcp/tools/list-ad-copy")).default as unknown as { handler: (a: unknown, c: unknown) => Promise<{ structuredContent: { frames: unknown[] } }> };
    const res = await tool.handler({ ad_id: "00000000-0000-0000-0000-000000000000" }, {});
    expect(res.structuredContent.frames[0]).toMatchObject({ headline: "Your day, a little bluer", subline: "", other_sizes: { "9:16": { headline: "bag", subline: "fhjfh" } } });
  });

  it("update_ad_copy writes base and main size together", async () => {
    const tool = (await import("@/lib/mcp/tools/update-ad-copy")).default as unknown as { handler: (a: unknown, c: unknown) => Promise<unknown> };
    await tool.handler({ frame_id: "f1", headline: "Bluer days" }, {});
    const patch = rows["update"] as TextFrame;
    expect(patch.headline?.text).toBe("Bluer days");
    expect(textAt(patch, "1:1", "headline")).toBe("Bluer days");
    expect(textAt(patch, "9:16", "headline")).toBe("bag");
  });
});

describe("main size comes from primary_format, never the order of formats", () => {
  it("syncs the base from 1:1 when formats lists 9:16 first", () => {
    const f = reelFrame();
    const project = { primary_format: "1:1", formats: ["9:16", "1:1"] };
    const fixed = syncBaseText(f, project.primary_format, project.formats);
    expect(fixed.headline?.text).toBe("Your day, a little bluer");
    expect(textAt(fixed, "9:16", "headline")).toBe("bag");
  });
});
