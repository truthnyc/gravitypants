import type { Format } from "./types";

export type ReelSizeRow = { brand_kit_id: string | null; primary_format: Format; created_at: string; deleted_at?: string | null };

/**
 * Main size preset for a new reel made from photos: the last reel made with that kit,
 * else the size most used across all of the kit's reels (trashed ones included), else 9:16.
 */
export function presetMainSize(kitId: string | null, reels: ReelSizeRow[]): Format {
  const mine = reels.filter((r) => (r.brand_kit_id ?? null) === kitId);
  const live = mine.filter((r) => !r.deleted_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (live[0]) return live[0].primary_format;
  const counts = new Map<Format, { n: number; last: string }>();
  for (const r of mine) {
    const c = counts.get(r.primary_format) ?? { n: 0, last: "" };
    counts.set(r.primary_format, { n: c.n + 1, last: r.created_at > c.last ? r.created_at : c.last });
  }
  const best = [...counts.entries()].sort((a, b) => b[1].n - a[1].n || b[1].last.localeCompare(a[1].last))[0];
  return best?.[0] ?? "9:16";
}

/** Photos dropped elsewhere (Reels page) wait here until the New reel screen picks them up. */
let pending: File[] = [];
export function stashNewReelPhotos(files: File[]) { pending = files; }
export function takeNewReelPhotos(): File[] { const out = pending; pending = []; return out; }
