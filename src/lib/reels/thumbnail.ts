// After an export is counted, save the Reels library poster (WebP, 640 and 320 wide) and remember the 4:5 MP4 for hover previews.
// Drawn with the same renderAt as preview/export, from the first slide's resting point (text and motion settled).
import { supabase } from "@/integrations/supabase/client";
import { renderAt, restTime, type BrandStyle } from "@/render/renderFrame";
import { toast } from "sonner";
import { exportedFormats } from "./formats";
import type { Format, Frame, Project } from "@/lib/stillframe/types";

const RATIO: Record<Format, number> = { "9:16": 9 / 16, "4:5": 4 / 5, "1:1": 1, "16:9": 16 / 9, "5:4": 5 / 4 };

type Args = {
  ws: string; project: Project; frames: Frame[]; brand: BrandStyle; images: Map<string, HTMLImageElement>; stamp: string;
  files: { name: string; job: string; kind: string }[];
  jobs: Map<string, { kind: string; format: Format }>;
};

async function poster(a: Args, format: Format, width: number): Promise<Blob | null> {
  const height = Math.round(width / RATIO[format]);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d"); if (!ctx) return null;
  renderAt(ctx, a.project, a.frames, format, restTime(a.frames, 0), { width, height, images: a.images, brand: a.brand, completeText: true });
  return new Promise((r) => canvas.toBlob((b) => r(b), "image/webp", 0.78));
}

export async function saveReelSummary(a: Args): Promise<void> {
  try {
    const format = (a.project.primary_format as Format) in RATIO ? (a.project.primary_format as Format) : "4:5";
    const [big, small] = await Promise.all([poster(a, format, 640), poster(a, format, 320)]);
    const base = `${a.ws}/${a.project.id}`;
    const opts = { contentType: "image/webp", upsert: true, cacheControl: "31536000" };
    let failed = !big || !small;
    if (big) { const { error } = await supabase.storage.from("reel-thumbnails").upload(`${base}/640.webp`, big, opts); if (error) { failed = true; console.error("Reel poster upload failed", a.project.id, error.message); } }
    let thumb: string | null = null;
    if (small) { const { error } = await supabase.storage.from("reel-thumbnails").upload(`${base}/320.webp`, small, opts); if (error) { failed = true; console.error("Reel poster upload failed", a.project.id, error.message); } else thumb = `${base}/320.webp`; }
    const pick = (f: Format) => a.files.find((x) => x.kind === "mp4" && a.jobs.get(x.job)?.format === f);
    const prev = pick("4:5") ?? pick("9:16") ?? pick("1:1");
    const update: { thumb_path?: string; preview_path?: string; exported_formats?: string[] } = {};
    const sizes = exportedFormats(a.files.map((x) => x.name));
    if (sizes.length) update.exported_formats = sizes;
    if (thumb) update.thumb_path = thumb;
    if (prev) update.preview_path = `${a.ws}/exports/${a.project.id}/${a.stamp}/${prev.name}`;
    if (Object.keys(update).length) {
      const { error } = await supabase.from("projects").update(update).eq("id", a.project.id);
      if (error) { failed = true; console.error("Reel summary update failed", a.project.id, error.message); }
    }
    if (failed) toast.message("Your export is saved, but its Reels picture couldn't be updated.");
  } catch (e) {
    console.error("Reel poster not saved", a.project.id, e);
    toast.message("Your export is saved, but its Reels picture couldn't be updated.");
  }
}
