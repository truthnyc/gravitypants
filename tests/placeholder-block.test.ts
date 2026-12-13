import { describe, expect, it } from "vitest";
import { assertNoPlaceholderText, placeholderBlock, placeholderIssues } from "@/lib/stillframe/placeholder-text";
import { exportGif, exportMp4, type RenderInput } from "@/render/exportMedia";
import { reelPlaceholderGuard } from "@/lib/meta/placeholder-guard.server";

describe("placeholder export and advertising protection", () => {
  const frames = [{ headline: { text: "[Your headline]" } }, { subline: { text: "[Your text]" } }];
  it("blocks Export and identifies every affected photo and panel", () => {
    expect(placeholderBlock(frames, "export").blocked).toBe(true);
    expect(placeholderIssues(frames)).toEqual([{ photo: 1, panel: "headline" }, { photo: 2, panel: "subline" }]);
    expect(() => assertNoPlaceholderText(frames)).toThrow("Photos 1, 2 still have placeholder text. Replace or remove it before you export.");
  });
  it("checks the actual text at each selected size", () => {
    const sized = [{ headline: { text: "Real headline" }, format_overrides: { "1:1": { headline: { text: "[Your headline]" } }, "4:5": { headline: { text: "Another real headline" } } } }];
    expect(placeholderBlock(sized, "export", ["1:1"]).blocked).toBe(true);
    expect(placeholderBlock(sized, "export", ["4:5"]).blocked).toBe(false);
    expect(placeholderIssues(sized)).toEqual([{ photo: 1, panel: "headline", format: "1:1" }]);
  });
  it("allows clearing either text box, including per-size empty text and removed elements", () => {
    expect(placeholderBlock([{ headline: { text: "" }, subline: { text: "" } }], "export").blocked).toBe(false);
    const sized = [{ headline: { text: "[Your headline]" }, subline: { text: "[Your text]" }, format_overrides: { "1:1": { headline: { text: "" }, subline: null } } }];
    expect(placeholderBlock(sized, "export", ["1:1"]).blocked).toBe(false);
  });
  it("allows staff template preparation and previews but not staff reel exports", () => {
    expect(placeholderBlock(frames, "template").blocked).toBe(false);
    expect(placeholderBlock(frames, "export").blocked).toBe(true);
  });
  it("blocks MP4 and GIF before any encoding starts", async () => {
    const input = { frames, format: "1:1" } as RenderInput;
    await expect(exportMp4(input, 30, new AbortController().signal, () => undefined)).rejects.toThrow("Photos 1, 2 still have placeholder text");
    await expect(exportGif(input, { fps: 15, colors: "best", loop: "forever" }, new AbortController().signal, () => undefined)).rejects.toThrow("Photos 1, 2 still have placeholder text");
  });
  it("blocks Meta and reads stored per-size text using a workspace-scoped project", async () => {
    const queries: Array<{ table: string; filters: Array<[string, unknown]> }> = [];
    const db = { from(table: string) {
      const query = { table, filters: [] as Array<[string, unknown]> }; queries.push(query);
      const chain = { select() { return chain; }, eq(key: string, value: unknown) { query.filters.push([key, value]); return chain; }, async maybeSingle() { return { data: { id: "reel", formats: ["1:1"] }, error: null }; }, async order() { return { data: [{ headline: { text: "Real line" }, format_overrides: { "1:1": { subline: { text: "[Your text]" } } } }], error: null }; } };
      return chain;
    } };
    const check = await reelPlaceholderGuard(db, "workspace", "own:reel");
    expect(check.blocked).toBe(true);
    expect(check.issues).toEqual([{ photo: 1, panel: "subline", format: "1:1" }]);
    expect(check.editId).toBe("reel");
    expect(queries[0]?.filters).toContainEqual(["workspace_id", "workspace"]);
  });
});