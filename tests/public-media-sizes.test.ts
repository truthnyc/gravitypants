import { describe, expect, it } from "vitest";
import { sizedPhotoPath, sizedPhotoSrc, sizedPhotoSrcSet, sizedWidth } from "@/lib/site/sized-photo";
import { previewPosterPath } from "@/lib/site/reels";

describe("smaller copies of public photos and reel stills", () => {
  it("offers the browser a 320 and a 640 copy of a homepage photo", () => {
    expect(sizedPhotoSrcSet("/site-photo/abc.jpg")).toBe("/site-photo/abc.jpg?w=320 320w, /site-photo/abc.jpg?w=640 640w");
    expect(sizedPhotoSrc("/site-photo/abc.jpg", 320)).toBe("/site-photo/abc.jpg?w=320");
    expect(sizedPhotoPath("abc.jpg", 320)).toBe("homepage/sized/abc-320.webp");
    expect(sizedPhotoPath("abc.jpg")).toBe("homepage/sized/abc-640.webp");
  });

  it("leaves photos from anywhere else untouched", () => {
    expect(sizedPhotoSrcSet("https://example.com/a.jpg")).toBeUndefined();
    expect(sizedPhotoSrc("https://example.com/a.jpg", 320)).toBe("https://example.com/a.jpg");
  });

  it("only serves the widths that are kept", () => {
    expect(sizedWidth("320")).toBe(320);
    expect(sizedWidth("640")).toBe(640);
    expect(sizedWidth("5000")).toBeNull();
    expect(sizedWidth(null)).toBeNull();
  });

  it("keeps a reel's small still beside its preview clip", () => {
    expect(previewPosterPath("site-reels:previews/dir-123-s.mp4")).toBe("site-reels:previews/dir-123-s.webp");
  });
});
