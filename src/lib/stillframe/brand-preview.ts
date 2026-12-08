import type { Format } from "./types";
import { anchorParts } from "@/render/renderFrame";

/** What each size is for, shown under its placement grid. */
export const FORMAT_USE: Record<Format, { use: string; meta: boolean }> = {
  "1:1": { use: "Feed", meta: false },
  "4:5": { use: "Feed", meta: true },
  "9:16": { use: "Reels & Stories", meta: true },
  "16:9": { use: "YouTube", meta: false },
  "5:4": { use: "Landscape", meta: false },
};

/** CSS position for a logo inside a preview frame, as percentages (5% safe margin). */
export function logoBox(anchor: string | null | undefined, sizePct: number): { left: string; top: string; width: string; transform: string } {
  const { col, row } = anchorParts(anchor);
  const pos = [5, 50, 95];
  const shift = ["0%", "-50%", "-100%"];
  return { left: `${pos[col]}%`, top: `${pos[row]}%`, width: `${Math.min(90, Math.max(1, sizePct))}%`, transform: `translate(${shift[col]}, ${shift[row]})` };
}
