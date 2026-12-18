/** Pure rules for the Edit step's left panel, so they can be tested without the editor. */
export const PANEL_KEY = "gp-studio-panel";

export type PanelSection = "photo" | "background" | "headline" | "subline" | "logo" | "timing";
export type PanelTarget = PanelSection | "photos";
export const PANEL_SECTIONS: PanelSection[] = ["photo", "background", "headline", "subline", "logo", "timing"];
export const PANEL_LABEL: Record<PanelSection, string> = { photo: "Photo", background: "Background", headline: "Headline", subline: "Subline", logo: "Logo", timing: "Timing & transition" };

/** The saved choice wins; with nothing saved the panel starts collapsed on screens narrower than 1280px. */
export function initialPanelOpen(saved: string | null, width: number, legacy?: string | null): boolean {
  if (saved === "open") return true;
  if (saved === "collapsed") return false;
  if (legacy === "0") return false;
  return width >= 1280;
}

/** 0:02.50 */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds * 100) / 100);
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(2).padStart(5, "0")}`;
}

/** Where a frame sits in the video: "0:02.50–0:05.00". */
export function frameRange(frames: { duration_sec: number }[], index: number): string {
  let start = 0;
  for (let i = 0; i < index; i++) start += frames[i]?.duration_sec ?? 0;
  return `${clock(start)}–${clock(start + (frames[index]?.duration_sec ?? 0))}`;
}
