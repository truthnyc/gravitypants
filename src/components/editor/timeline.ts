/** Pure geometry for the studio timeline, so widths, ruler and playhead agree and can be tested. */
export const PX_PER_SEC = 40;
/** Short reels stretch up to this scale to use the free width. */
export const MAX_PX_PER_SEC = 72;
/** Narrowest block that still fits its number, menu and duration chip. */
export const MIN_BLOCK = 76;
export const BLOCK_GAP = 2;
const MIN_END = 48;

export type TimelineBlock = { x: number; w: number; start: number; dur: number };
export type TimelineLayout = { blocks: TimelineBlock[]; end: TimelineBlock | null; width: number };

/** Block widths are proportional to duration; very short frames stop shrinking at MIN_BLOCK. */
/** Scale that fills the available width, between the normal and the stretched scale. */
export function fitScale(durations: number[], endSeconds: number, available: number): number {
  const total = durations.reduce((a, d) => a + Math.max(0, d), 0) + Math.max(0, endSeconds);
  if (!total || !available) return PX_PER_SEC;
  return Math.max(PX_PER_SEC, Math.min(MAX_PX_PER_SEC, Math.floor((available - durations.length * BLOCK_GAP) / total)));
}

export function timelineLayout(durations: number[], endSeconds = 0, scale = PX_PER_SEC): TimelineLayout {
  let x = 0;
  let start = 0;
  const blocks = durations.map((d) => {
    const dur = Math.max(0, d);
    const b = { x, w: Math.max(MIN_BLOCK, Math.round(dur * scale)), start, dur };
    x += b.w + BLOCK_GAP;
    start += dur;
    return b;
  });
  const end = endSeconds > 0 && blocks.length ? { x, w: Math.max(MIN_END, Math.round(endSeconds * scale)), start, dur: endSeconds } : null;
  const last = end ?? blocks[blocks.length - 1];
  return { blocks, end, width: last ? last.x + last.w : 0 };
}

/** Horizontal position of a moment in the video, following each block's own scale. */
export function xAt(layout: TimelineLayout, t: number): number {
  const all = layout.end ? [...layout.blocks, layout.end] : layout.blocks;
  if (!all.length) return 0;
  const time = Math.max(0, t);
  for (const b of all) {
    if (time < b.start + b.dur) return b.x + (b.dur > 0 ? ((time - b.start) / b.dur) * b.w : 0);
  }
  return layout.width;
}

/** One ruler mark per second, placed with the same mapping as the playhead. */
export function rulerTicks(layout: TimelineLayout): { x: number; label: string }[] {
  const all = layout.end ? [...layout.blocks, layout.end] : layout.blocks;
  const last = all[all.length - 1];
  if (!last) return [];
  const total = last.start + last.dur;
  const ticks: { x: number; label: string }[] = [];
  for (let s = 0; s <= Math.floor(total + 1e-6); s++) ticks.push({ x: Math.round(xAt(layout, s)), label: `${s}s` });
  return ticks;
}
