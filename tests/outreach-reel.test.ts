import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkedPreviewBytes, openOutreachReel, outreachReelDetail, replaceOutreachPreview } from "@/lib/stillframe/outreach-reel.server";

function fixture() {
  const state = { approved: false, path: "invite/original.gif", saved: true, project: true, frames: 4, uploadError: false, sessionError: false, signingError: false };
  const writes: { table: string; value: any }[] = [];
  const ranges: number[][] = [];
  const upload = vi.fn(async () => ({ error: state.uploadError ? {} : null }));
  const remove = vi.fn(async () => ({ error: null }));
  const sign = vi.fn(async () => ({ data: state.signingError ? null : { signedUrl: "https://private.example/signed-original.gif" }, error: state.signingError ? {} : null }));
  const db: any = { storage: { from: () => ({ upload, remove, createSignedUrl: sign }) }, from: (table: string) => {
    let mode = "read"; let value: any; let single = false; let head = false;
    const chain: any = {
      select: (_: string, options?: any) => { head = !!options?.head; return chain; },
      eq: () => chain, is: () => chain, in: () => chain, order: () => chain, ilike: () => chain,
      range: (a: number, b: number) => { ranges.push([a, b]); return chain; },
      update: (v: any) => { mode = "update"; value = v; writes.push({ table, value: v }); return chain; },
      insert: (v: any) => { mode = "insert"; value = v; writes.push({ table, value: v }); return chain; },
      maybeSingle: () => { single = true; return chain; },
      then: (resolve: (v: any) => unknown) => {
        let data: any = [];
        if (table === "brand_outreach") data = mode === "update" ? (state.saved ? { id: "invite" } : null) : { id: "invite", brand: "Brand", preview_path: state.path, approved_at: state.approved ? "now" : null, preview_project_id: null };
        if (table === "projects") data = state.project ? single ? { id: "project", name: "Original", workspace_id: "source" } : Array.from({ length: 21 }, (_, n) => ({ id: `p${n}`, name: "Original", workspace_id: "source" })) : null;
        if (table === "workspaces") data = [{ id: "source", name: "Original brand" }];
        resolve({ data, count: head ? state.frames : null, error: table === "support_sessions" && state.sessionError ? {} : null });
      },
    }; return chain;
  } };
  return { db, state, writes, ranges, upload, remove, sign };
}
const gif = { name: "new_1080x1080.gif", type: "image/gif" as const, data: btoa("GIF89a1234567890") };
beforeEach(() => vi.clearAllMocks());
describe("invitation reel editing", () => {
  it("lists original projects before approval, without guessing a source or publishing", async () => {
    const f = fixture();
    const result = await outreachReelDetail(f.db, "invite", "", 2);
    expect(result.source).toBeNull(); expect(result.invitation.approved).toBe(false);
    expect(result.projects).toHaveLength(20); expect(result.hasMore).toBe(true); expect(f.ranges).toEqual([[20, 40]]);
    expect(f.writes).toHaveLength(0);
  });
  it("shows the exact sent file with a short-lived private link before approval", async () => {
    const f = fixture(); const result = await outreachReelDetail(f.db, "invite", "", 1);
    expect(f.sign).toHaveBeenCalledWith("invite/original.gif", 600);
    expect(result.invitation.previewUrl).toBe("https://private.example/signed-original.gif");
    expect(result.invitation.previewError).toBeNull(); expect(result.source).toBeNull();
    expect(f.writes).toHaveLength(0);
  });
  it("reports a sent-file loading failure without hiding editable reels", async () => {
    const f = fixture(); f.state.signingError = true;
    const result = await outreachReelDetail(f.db, "invite", "", 1);
    expect(result.invitation.previewUrl).toBeNull(); expect(result.invitation.previewError).toContain("Couldn't load the sent reel");
    expect(result.projects).toHaveLength(20);
  });
  it("links the explicitly chosen project and starts audited, time-limited existing editing", async () => {
    const f = fixture(); await expect(openOutreachReel(f.db, "admin", "invite", "project")).resolves.toEqual({ projectId: "project" });
    expect(f.writes).toContainEqual({ table: "brand_outreach", value: { preview_project_id: "project" } });
    const session = f.writes.find((w) => w.table === "support_sessions" && w.value.expires_at)!.value;
    expect(session.workspace_id).toBe("source"); expect(session.admin_user_id).toBe("admin");
    expect(new Date(session.expires_at).getTime() - Date.now()).toBeGreaterThan(29 * 60 * 1000);
    expect(f.writes.some((w) => w.table === "admin_audit_log")).toBe(true);
    expect(f.writes.some((w) => w.value.approved_at || w.value.status)).toBe(false);
  });
  it.each(["missing", "empty", "session"])("doesn't open an unavailable %s source", async (kind) => {
    const f = fixture(); if (kind === "missing") f.state.project = false; if (kind === "empty") f.state.frames = 0; if (kind === "session") f.state.sessionError = true;
    await expect(openOutreachReel(f.db, "admin", "invite", "project")).rejects.toThrow();
    expect(f.writes.filter((w) => w.table === "brand_outreach")).toHaveLength(0);
  });
  it("replaces only the private invitation file at a new path and retains the old file", async () => {
    const f = fixture(); await expect(replaceOutreachPreview(f.db, "admin", "invite", f.state.path, gif)).resolves.toEqual({ ok: true });
    const path = f.upload.mock.calls[0]?.[0];
    expect(path).toMatch(/^invite\/[^/]+\/new_1080x1080.gif$/); expect(f.remove).not.toHaveBeenCalled();
    expect(f.writes.find((w) => w.table === "brand_outreach")?.value).toMatchObject({ preview_path: path });
    expect(f.writes.some((w) => w.table === "directory_reels" || w.value.approved_at || w.value.sent_at)).toBe(false);
  });
  it.each(["approved", "stale"])("refuses an %s preview replacement before upload", async (kind) => {
    const f = fixture(); if (kind === "approved") f.state.approved = true;
    await expect(replaceOutreachPreview(f.db, "admin", "invite", kind === "stale" ? "wrong" : f.state.path, gif)).rejects.toThrow();
    expect(f.upload).not.toHaveBeenCalled();
  });
  it("doesn't change the pointer when upload fails", async () => {
    const f = fixture(); f.state.uploadError = true;
    await expect(replaceOutreachPreview(f.db, "admin", "invite", f.state.path, gif)).rejects.toThrow("current reel is unchanged");
    expect(f.writes).toHaveLength(0);
  });
  it("cleans only the new file when the approval/pointer guard loses a race", async () => {
    const f = fixture(); f.state.saved = false;
    await expect(replaceOutreachPreview(f.db, "admin", "invite", f.state.path, gif)).rejects.toThrow("current reel is unchanged");
    expect(f.remove).toHaveBeenCalledWith([f.upload.mock.calls[0]?.[0]]);
  });
  it("rejects invalid or oversized preview files", () => {
    expect(() => checkedPreviewBytes({ ...gif, data: btoa("not a gif") })).toThrow("valid exported");
    expect(() => checkedPreviewBytes({ ...gif, data: btoa("GIF89a" + "a".repeat(5 * 1024 * 1024)) })).toThrow("up to 5 MB");
  });
});
