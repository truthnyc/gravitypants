import type { EditorDoc } from "@/lib/stillframe/data";
import type { Format } from "@/lib/stillframe/types";
import { FORMAT_SIZE } from "@/render/formats";
import { resolveFrame } from "@/render/renderFrame";

export { findProblems, type FitBox } from "@/render/fit";
import { findProblems } from "@/render/fit";
/** `format` is the preview shape label. */
export type FitIssue = { format: string; frame: number; text: string };

const SHAPES: { shape: string; layout: Format; width: number; height: number }[] = [
  { shape: "9:16", layout: "9:16", ...FORMAT_SIZE["9:16"] },
  { shape: "4:5", layout: "4:5", ...FORMAT_SIZE["4:5"] },
  { shape: "1:1", layout: "1:1", ...FORMAT_SIZE["1:1"] },
  { shape: "5:4", layout: "5:4", ...FORMAT_SIZE["5:4"] },
  { shape: "16:9", layout: "16:9", ...FORMAT_SIZE["16:9"] },
];

/** Lays every frame out off-screen at each size with the same layout code the preview uses. */
export function checkFit(doc: EditorDoc, images: Map<string, HTMLImageElement>): FitIssue[] {
  if (typeof document === "undefined") return [];
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];
  const issues: FitIssue[] = [];
  for (const { shape, layout: format, width, height } of SHAPES) {
    const W = width / 2;
    const H = height / 2;
    canvas.width = W;
    canvas.height = H;
    doc.frames.forEach((_f, i) => {
      const r = resolveFrame(ctx, doc.project, doc.frames, i, format, W, H, images);
      const l = r.layout;
      // A subline kept under the headline lives in the same block, so it never "overlaps" it.
      const under = r.frame?.subline?.keep_under_headline ?? true;
      const boxes = { headline: l.headline, subline: l.subline, logo: l.logo };
      for (const text of findProblems(boxes, W, H)) {
        if (under && text === "the headline overlaps the subline") continue;
        issues.push({ format: shape, frame: i, text });
      }
    });
  }
  return issues;
}
