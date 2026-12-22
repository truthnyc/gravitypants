import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-ui";
import { EmptyStrip, StudioBottom, StudioKitRow, StudioPanel, StudioShell } from "@/components/app-ui/StudioLayout";
import { useBrandKits, useCreateAdFromPhotos, useReelSizeRows, type UploadProgress } from "@/lib/stillframe/data";
import { isAcceptedImage } from "@/lib/stillframe/media";
import { presetMainSize, takeNewReelPhotos } from "@/lib/stillframe/new-reel";
import type { Format } from "@/lib/stillframe/types";
import { cn } from "@/lib/utils";
import { FormatChooser } from "./FormatChooser";
import { FromLink } from "./FromLink";

type Picked = { file: File; url: string; key: string };

/** "New reel": one screen — photos, brand kit (default preselected) and main size — then Edit. */
export function NewReelScreen() {
  const navigate = useNavigate();
  const create = useCreateAdFromPhotos();
  const { data: kits } = useBrandKits();
  const { data: rows } = useReelSizeRows();
  const [kitId, setKitId] = useState<string | null | undefined>(undefined);
  const [format, setFormat] = useState<Format | null>(null);
  const [touched, setTouched] = useState(false);
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploads, setUploads] = useState<UploadProgress[]>([]);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (kitId === undefined && kits) setKitId(kits.find((k) => k.is_default)?.id ?? null); }, [kits, kitId]);
  const preset = useMemo(() => (kitId === undefined || !rows ? null : presetMainSize(kitId, rows)), [kitId, rows]);
  useEffect(() => { if (!touched && preset) setFormat(preset); }, [preset, touched]);
  const add = (files: File[]) => {
    const ok = files.filter(isAcceptedImage);
    if (files.length && !ok.length) { toast.error("Please choose JPG, PNG, HEIC or WebP photos"); return; }
    setPhotos((p) => [...p, ...ok.map((file) => ({ file, url: URL.createObjectURL(file), key: `${file.name}-${file.size}-${Math.random()}` }))]);
  };
  useEffect(() => { add(takeNewReelPhotos()); /* photos dropped on the Reels page */ }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const main = format ?? "9:16";
  const busy = create.isPending;
  const progress = uploads.length ? Math.round(uploads.reduce((s, u) => s + u.progress, 0) / uploads.length) : 0;
  const start = async () => {
    try {
      const id = await create.mutateAsync({ files: photos.map((p) => p.file), onProgress: setUploads, format: main, kitId: kitId ?? null });
      navigate({ to: "/app/ad/$id/edit", params: { id } });
    } catch {
      setUploads([]);
      toast.error("Those photos could not be uploaded. Please try again.");
    }
  };

  return (
    <StudioShell
      adId="" step="photos" title={{ name: "New reel" }}
      kit={<StudioKitRow kits={kits} kitId={kitId ?? null} onKit={setKitId} disabled={busy} />}
      next={<AppButton disabled={busy || !photos.length} onClick={() => void start()}>{busy ? <span className="tabular-nums">Uploading… {progress}%</span> : <>Create reel <ChevronRight className="size-4" strokeWidth={1.7} /></>}</AppButton>}
      panel={
        <StudioPanel step="photos" title="New reel" description="Paste a product link, or add your photos, then check the brand kit and main size." footer="You can change the size, kit and photos any time.">
          <FromLink format={main} kitId={kitId ?? null} />
          <p className="mb-4 text-[13px] font-medium text-ap-muted">Or start with your own photos</p>
          <FormatChooser format={main} onFormat={(f) => { setTouched(true); setFormat(f); }} />
          <p className="mt-6 text-[14px] text-ap-body">Prefer a ready-made layout? <Link to="/app/new/format" className="font-medium text-ap-blue hover:underline">Start from a template</Link></p>
        </StudioPanel>
      }
      stage={
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); add(Array.from(e.dataTransfer.files)); }}
          className={cn("mt-5 flex min-h-[320px] w-full flex-1 flex-col items-center justify-center gap-4 rounded border-2 border-dashed bg-ap-card p-4", dragging ? "border-ap-blue" : "border-ap-switch-off")}
        >
          {photos.length ? (
            <ul aria-label="Chosen photos" className="grid w-full max-w-[720px] grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-5">
              {photos.map((p, i) => <li key={p.key} className="relative aspect-[4/5] overflow-hidden rounded bg-ap-panel">
                <img src={p.url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                <span className="absolute left-1 top-1 rounded bg-ap-card px-1.5 text-[12px] font-medium tabular-nums text-ap-ink">{i + 1}</span>
                {!busy && <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((all) => all.filter((x) => x.key !== p.key))} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-ap-card text-ap-ink"><X className="size-3.5" strokeWidth={1.7} /></button>}
              </li>)}
            </ul>
          ) : <ImagePlus className="size-8 text-ap-muted" strokeWidth={1.7} />}
          <p className="text-center text-[15px] text-ap-body">{photos.length ? "Drop more photos, or" : "Drop photos here, or"}</p>
          <AppButton variant={photos.length ? "ghost" : "primary"} disabled={busy} onClick={() => input.current?.click()}>Choose photos</AppButton>
          <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; add(f); }} />
        </div>
      }
      bottom={<StudioBottom disabled legend={photos.length ? `${photos.length} photo${photos.length === 1 ? "" : "s"}` : "No photos yet"}><EmptyStrip /></StudioBottom>}
    />
  );
}
