import { useEffect, useRef, useState } from "react";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { Format } from "@/lib/stillframe/types";
import { FORMAT_SIZE } from "@/render/formats";
import { renderAt, restTime } from "@/render/renderFrame";
import { cn } from "@/lib/utils";

/** Small still of one frame, drawn by the same render engine as the preview. */
export function FrameThumb({
  doc,
  index,
  format,
  images,
  version,
  width,
  className,
}: {
  doc: EditorDoc;
  index: number;
  format: Format;
  images: Map<string, HTMLImageElement>;
  version: number;
  width: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = FORMAT_SIZE[format];
  const w = width;
  const h = Math.round((width * size.height) / size.width);

  const [fontsTick, setFontsTick] = useState(0);
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts) return;
    const bump = () => setFontsTick((n) => n + 1);
    document.fonts.addEventListener("loadingdone", bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    renderAt(ctx, doc.project, doc.frames, format, restTime(doc.frames, index), {
      width: w,
      height: h,
      images,
    });
  }, [doc, index, format, images, version, w, h, fontsTick]);

  return <canvas ref={ref} width={w} height={h} className={cn("object-cover", className)} />;
}

/** Timeline block background: one still of the frame, repeated along the block like a film strip. */
export function FrameFilm({ doc, index, format, images, version, width, height, className }: {
  doc: EditorDoc; index: number; format: Format; images: Map<string, HTMLImageElement>; version: number; width: number; height: number; className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const size = FORMAT_SIZE[format];
  const [fontsTick, setFontsTick] = useState(0);
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts) return;
    const bump = () => setFontsTick((n) => n + 1);
    document.fonts.addEventListener("loadingdone", bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);
  const cw = Math.max(1, Math.round(width * 2));
  const ch = Math.max(1, Math.round(height * 2));
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const tw = Math.max(1, Math.round((ch * size.width) / size.height));
    const tile = document.createElement("canvas");
    tile.width = tw;
    tile.height = ch;
    const tctx = tile.getContext("2d");
    if (!tctx) return;
    renderAt(tctx, doc.project, doc.frames, format, restTime(doc.frames, index), { width: tw, height: ch, images });
    ctx.clearRect(0, 0, cw, ch);
    for (let x = 0; x < cw; x += tw) ctx.drawImage(tile, x, 0);
  }, [doc, index, format, images, version, cw, ch, size.width, size.height, fontsTick]);
  return <canvas ref={ref} width={cw} height={ch} className={cn("object-cover object-left", className)} />;
}
