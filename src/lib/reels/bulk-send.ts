// Pure rules for sending several reels at once and for the Reels "Source" filter. Shared by the Reels page and tests.
export const BULK_VIDEO_ORDER = ["4:5", "9:16", "1:1"] as const;

type ExportLike = { kind: string; ratio: string; stamp: string };

/** Newest export folder only; prefer 4:5 MP4, then 9:16, then 1:1, then a GIF. Other sizes don't count. */
export function pickBulkExport<T extends ExportLike>(files: T[]): T | null {
  if (!files.length) return null;
  const newest = files.reduce((m, f) => (f.stamp > m ? f.stamp : m), files[0]!.stamp);
  const latest = files.filter((f) => f.stamp === newest);
  for (const r of BULK_VIDEO_ORDER) {
    const hit = latest.find((f) => f.kind === "mp4" && f.ratio === r);
    if (hit) return hit;
  }
  return latest.find((f) => f.kind === "gif") ?? null;
}

/** Google Ads takes video only: newest export folder, vertical first (Shorts), then widescreen, square and 4:5. */
export const GOOGLE_ADS_VIDEO_ORDER = ["9:16", "16:9", "1:1", "4:5"] as const;
export function pickGoogleAdsExport<T extends ExportLike>(files: T[]): T | null {
  if (!files.length) return null;
  const newest = files.reduce((m, f) => (f.stamp > m ? f.stamp : m), files[0]!.stamp);
  const latest = files.filter((f) => f.stamp === newest && f.kind === "mp4");
  for (const r of GOOGLE_ADS_VIDEO_ORDER) {
    const hit = latest.find((f) => f.ratio === r);
    if (hit) return hit;
  }
  return null;
}

export const SOURCE_OPTIONS = [
  { id: "here", label: "Made here" },
  { id: "staff", label: "Made by Gravity Pants" },
  { id: "live", label: "On Aimanté" },
] as const;

/** What a Source selection shows: your own reels list (optionally only those on Aimanté) and which brand reels. */
export function sourceScope(source: string[]) {
  const all = source.length === 0;
  const here = all || source.includes("here");
  const live = all || source.includes("live");
  return {
    own: here || live,
    ownOnAimanteOnly: !here && live,
    origins: all ? ["staff", "live"] : source.filter((s) => s === "staff" || s === "live"),
  };
}
