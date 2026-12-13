import { describe, expect, it, vi } from "vitest";
const sb = vi.hoisted(() => ({ returned: [] as { id: string }[], sent: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  upsert: (rows: unknown[]) => { sb.sent.push(...rows); return { select: () => Promise.resolve({ data: sb.returned, error: null }) }; },
  update: () => ({ eq: () => ({ select: () => Promise.resolve({ data: [{ id: "p" }], error: null }) }) }),
  delete: () => ({ in: () => Promise.resolve({ error: null }) }),
}) } }));
import { framePayloadFromPhoto, saveEditorDoc, type EditorDoc } from "@/lib/stillframe/data";
import type { Frame } from "@/lib/stillframe/types";

const frame = (text: string): Frame => ({ id: "f1", project_id: "p", sort_order: 0, duration_sec: 2, photo: {} as Frame["photo"], transition_in: { type: "cut", speed: "smooth" }, logo_visible: true,
  headline: { text: "" }, subline: null, format_overrides: { "1:1": { headline: { text } } } });
const doc = (text: string): EditorDoc => ({ project: { id: "p", primary_format: "1:1", formats: ["1:1"] } as EditorDoc["project"], frames: [frame(text)] });

describe("editor saving", () => {
  it("throws (so the editor shows Not saved) when the database confirms fewer rows than were written", async () => {
    sb.returned = [];
    await expect(saveEditorDoc(doc("a"), doc("b"))).rejects.toThrow();
  });
  it("stores the main size's words as the base text", async () => {
    sb.returned = [{ id: "f1" }]; sb.sent = [];
    await saveEditorDoc(doc("a"), doc("Bluer days"));
    expect((sb.sent[0] as Frame).headline?.text).toBe("Bluer days");
  });
  it("new frames never store starter text", () => {
    expect(framePayloadFromPhoto({ assetId: "a", path: "p", url: null, width: 1, height: 1, name: "x" } as never, 0).headline?.text).toBe("");
  });
});
