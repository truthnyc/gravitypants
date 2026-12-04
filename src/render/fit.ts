export type FitBox = { x: number; y: number; w: number; h: number };
type El = "headline" | "subline" | "logo";

/** Pure check: elements outside the frame or overlapping (with breathing room as a fraction of the shorter side). */
export function findProblems(boxes: Partial<Record<El, FitBox | null>>, W: number, H: number, room = 0.03): string[] {
  const out: string[] = [];
  const els = (["headline", "subline", "logo"] as El[]).filter((e) => boxes[e]);
  for (const e of els) {
    const b = boxes[e]!;
    if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > W + 0.5 || b.y + b.h > H + 0.5) out.push(`the ${e} is cut off`);
  }
  const pad = (Math.min(W, H) * room) / 2;
  for (let i = 0; i < els.length; i++)
    for (let j = i + 1; j < els.length; j++) {
      const a = boxes[els[i]!]!;
      const b = boxes[els[j]!]!;
      const hit = a.x - pad < b.x + b.w + pad && b.x - pad < a.x + a.w + pad && a.y - pad < b.y + b.h + pad && b.y - pad < a.y + a.h + pad;
      if (hit) out.push(`the ${els[i]} overlaps the ${els[j]}`);
    }
  return out;
}
