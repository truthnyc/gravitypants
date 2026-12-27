import { describe, expect, it } from "vitest";
import { DEFAULT_GIF_QUALITY, DEFAULT_VIDEO_FPS, matchingQualityLevel, toggleSaveAs } from "@/lib/stillframe/export-quality";
import { sharePrimary } from "@/lib/directory/share-form";

describe("Export: Save as", () => {
  it("keeps at least one format on", () => {
    expect(toggleSaveAs({ mp4: true, gif: false, html5: false }, "mp4")).toEqual({ mp4: true, gif: false, html5: false });
    expect(toggleSaveAs({ mp4: true, gif: true, html5: false }, "mp4")).toEqual({ mp4: false, gif: true, html5: false });
    expect(toggleSaveAs({ mp4: true, gif: false, html5: false }, "gif")).toEqual({ mp4: true, gif: true, html5: false });
  });
});

describe("Export: Quality", () => {
  it("starts on Standard with the settings the app already used", () => {
    expect(matchingQualityLevel({ mp4: true, gif: false, fps: DEFAULT_VIDEO_FPS, gifQuality: DEFAULT_GIF_QUALITY })).toBe("standard");
  });
  it("reads High from 60 fps video and full-size GIFs", () => {
    expect(matchingQualityLevel({ mp4: true, gif: true, fps: 60, gifQuality: { size: "full", colors: "best", fps: 25 } })).toBe("high");
  });
  it("shows neither once the details are fine-tuned", () => {
    expect(matchingQualityLevel({ mp4: true, gif: false, fps: 30, gifQuality: DEFAULT_GIF_QUALITY })).toBeNull();
    expect(matchingQualityLevel({ mp4: true, gif: true, fps: 24, gifQuality: { size: "half", colors: "balanced", fps: 15 } })).toBeNull();
  });
  it("ignores settings of a format that is not being saved", () => {
    expect(matchingQualityLevel({ mp4: false, gif: true, fps: 30, gifQuality: DEFAULT_GIF_QUALITY })).toBe("standard");
  });
});

describe("Share: top-bar button", () => {
  const base = { show: false, hasReel: false, alreadyShared: false, agreed: false, approved: false, changed: false };
  it("is Done and leaves when sharing is off", () => {
    expect(sharePrimary(base)).toEqual({ label: "Done", saves: false, leaves: true });
  });
  it("saves before leaving when sharing was just switched off", () => {
    expect(sharePrimary({ ...base, hasReel: true, changed: true })).toEqual({ label: "Done", saves: true, leaves: true });
  });
  it("publishes or submits for review when sharing is on", () => {
    expect(sharePrimary({ ...base, show: true, approved: true }).label).toBe("Publish");
    expect(sharePrimary({ ...base, show: true }).label).toBe("Submit for review");
  });
  it("is Done for a shared reel with nothing changed, Save changes otherwise", () => {
    expect(sharePrimary({ ...base, show: true, hasReel: true, alreadyShared: true })).toEqual({ label: "Done", saves: false, leaves: true });
    expect(sharePrimary({ ...base, show: true, hasReel: true, alreadyShared: true, changed: true })).toEqual({ label: "Save changes", saves: true, leaves: false });
  });
  it("does not call a live reel metadata save Publish when permission is renewed", () => {
    expect(sharePrimary({ ...base, show: true, hasReel: true, alreadyShared: true, approved: true, agreed: true })).toEqual({ label: "Save changes", saves: true, leaves: false });
  });
});
