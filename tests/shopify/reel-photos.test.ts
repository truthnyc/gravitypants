import { describe, expect, it, vi } from "vitest";
import { loadReel } from "@/lib/shopify/reel.server";

function storageFor(frames: unknown[]) {
  const project = { id: "reel", primary_format: "1:1", formats: ["9:16", "1:1"], logo: null };
  const projects = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), is: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: project }) };
  const frameQuery = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockResolvedValue({ data: frames }) };
  const createSignedUrls = vi.fn(async (paths: string[]) => ({ data: paths.map((path) => ({ path, signedUrl: `signed:${path}` })) }));
  const admin = { from: vi.fn((table: string) => table === "projects" ? projects : frameQuery), storage: { from: vi.fn(() => ({ createSignedUrls })) } };
  return { admin, createSignedUrls };
}

describe("Shopify reel photo loading", () => {
  it("loads nine distinct main-size photos instead of the repeated stale base photo", async () => {
    const frames = Array.from({ length: 9 }, (_, i) => ({
      photo: { path: "ws/stale.webp" },
      format_overrides: { "1:1": { photo: { path: `ws/photo-${i}.webp` } }, "9:16": { photo: { path: "ws/tall.webp" } } },
    }));
    const { admin, createSignedUrls } = storageFor(frames);
    const result = await loadReel(admin as unknown as Parameters<typeof loadReel>[0], "ws", "reel");
    const expected = frames.map((_, i) => `ws/photo-${i}.webp`);
    expect(createSignedUrls).toHaveBeenCalledWith(expected, 3600);
    expect(Object.keys(result!.urls)).toEqual(expected);
    expect(result!.project.frames).toEqual(frames);
  });

  it("falls back to base photos, deduplicates them and never signs another workspace's photo", async () => {
    const { admin, createSignedUrls } = storageFor([
      { photo: { path: "ws/base.webp" } },
      { photo: { path: "ws/base.webp" }, format_overrides: { "9:16": { photo: { path: "ws/tall.webp" } } } },
      { photo: { path: "ws/stale.webp" }, format_overrides: { "1:1": { photo: { path: "other/private.webp" } } } },
    ]);
    const result = await loadReel(admin as unknown as Parameters<typeof loadReel>[0], "ws", "reel");
    expect(createSignedUrls).toHaveBeenCalledWith(["ws/base.webp"], 3600);
    expect(result!.urls).toEqual({ "ws/base.webp": "signed:ws/base.webp" });
  });
});