import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChevronRight, Plus, X } from "lucide-react";
import { AppButton, AppSectionLabel } from "@/components/app-ui";
import { AdMenu, TimelineTool, StageBar, StageSizes, StudioBottom, StudioCanvas, StudioKitRow, StudioPanel, StudioShell } from "@/components/app-ui/StudioLayout";
import { framePayloadFromPhoto, useBrandKits, type EditorDoc } from "@/lib/stillframe/data";
import { MAIN_SIZES, sizeLabel } from "@/lib/stillframe/main-size";
import { ACCEPTED_IMAGE_TYPES, uploadMedia } from "@/lib/stillframe/media";
import type { Format, Frame } from "@/lib/stillframe/types";
import { cn } from "@/lib/utils";
import { OutlineButton, PictureBadge, PictureTiles, pictureTileClass } from "@/components/app-ui/controls";
import { FrameThumb } from "./FrameThumb";
import { FrameRail } from "./FrameRail";
import { RESET_FRAMING } from "@/lib/stillframe/framing";
import { patchPhotoForFormat } from "@/lib/stillframe/format-settings";
import { useReelPlayer } from "./ReelPreview";
import { useAutosave, useEditorDoc, useRenderAssets } from "./use-editor";
import { useKitApplication } from "./use-kit-application";

const MAX = 20;

export function PhotosStep({ initial, readOnly = false }: { initial: EditorDoc; readOnly?: boolean }) {
  const { doc, apply, undo, redo, canUndo, canRedo } = useEditorDoc(initial);
  const status = useAutosave(doc, !readOnly);
  const { data: kits } = useBrandKits();
  const applyKit = useKitApplication(doc, kits, apply, undo, readOnly);
  const player = useReelPlayer(doc);
  const { images, version } = useRenderAssets(doc, player.brand);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const frames = doc.frames;

  const addFiles = async (all: File[]) => {
    const files = all.filter((f) => f.type.startsWith("image/") || /\.hei[cf]$/i.test(f.name)).slice(0, Math.max(0, MAX - frames.length));
    if (!files.length) {
      if (all.length) toast(frames.length >= MAX ? `An ad can have up to ${MAX} photos.` : "Those files aren't photos.");
      return;
    }
    setUploading(true);
    try {
      const added: Frame[] = [];
      for (const file of files) {
        const photo = await uploadMedia(file, "photo");
        const payload = framePayloadFromPhoto(photo, 1);
        added.push({
          ...(payload as unknown as Frame),
          id: crypto.randomUUID(),
          project_id: doc.project.id,
          photo: payload.photo as Frame["photo"],
          headline: null,
        });
      }
      // Template frames without a photo are filled first, so their styles are kept.
      apply((d) => {
        const queue = [...added];
        const filled = d.frames.map((f) => (!f.photo?.path && queue.length ? { ...f, photo: { ...f.photo, ...queue.shift()!.photo } } : f));
        return { ...d, frames: [...filled, ...queue] };
      });
      toast(`${added.length} ${added.length === 1 ? "photo" : "photos"} added`);
    } catch {
      toast.error("Some photos couldn't be added. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const remove = (i: number) => {
    if (frames.length <= 1) {
      toast("An ad needs at least one photo.");
      return;
    }
    apply((d) => ({ ...d, frames: d.frames.filter((_, j) => j !== i) }));
  };
  const reorder = (from: number, to: number) =>
    apply((d) => {
      const next = [...d.frames];
      const [moved] = next.splice(from, 1);
      if (moved) next.splice(to, 0, moved);
      return { ...d, frames: next };
    });
  const duplicate = (i: number) => {
    const src = frames[i];
    if (!src) return;
    if (frames.length >= MAX) { toast(`An ad can have up to ${MAX} photos.`); return; }
    const copy = { ...structuredClone(src), id: crypto.randomUUID() };
    apply((d) => { const next = [...d.frames]; next.splice(i + 1, 0, copy); return { ...d, frames: next }; });
  };
  const removePhoto = (i: number) =>
    apply((d) => ({ ...d, frames: d.frames.map((f, j) => (j === i ? { ...f, photo: { ...f.photo, asset_id: null, path: null, url: null, name: null, background: "solid", background_color: f.photo?.background_color || "#0071E3" } } as Frame : f)) }));
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceAt = useRef(0);
  const replacePhoto = (i: number) => { replaceAt.current = i; replaceRef.current?.click(); };
  const onReplaceFile = async (file: File) => {
    if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) { toast.error("That file isn't a photo we can use. Try a JPG, PNG or WebP."); return; }
    const at = replaceAt.current;
    setUploading(true);
    try {
      const up = await uploadMedia(file, "photo");
      apply((d) => ({ ...d, frames: d.frames.map((f, j) => (j === at ? patchPhotoForFormat(f, d.project.primary_format, { asset_id: up.assetId, path: up.path, url: up.path, name: file.name, ...RESET_FRAMING }) : f)) }));
    } catch {
      toast.error("That photo couldn't be added. Try again.");
    } finally {
      setUploading(false);
    }
  };
  const ratioOf = (f: Format) => { const s = MAIN_SIZES.find((x) => x.format === f)!; return s.width / s.height; };
  const px = MAIN_SIZES.find((x) => x.format === player.format)!;

  return (
    <StudioShell
      adId={doc.project.id}
      step="photos"
      title={{ name: doc.project.name, onRename: (name) => apply((d) => ({ ...d, project: { ...d.project, name } })), status: readOnly ? undefined : status, readOnly }}
      undo={readOnly ? undefined : { canUndo, canRedo, onUndo: undo, onRedo: redo }}
      menu={<AdMenu doc={doc} readOnly={readOnly} />}
      kit={<StudioKitRow kits={kits} kitId={doc.project.brand_kit_id ?? null} onKit={(id) => applyKit(kits?.find((k) => k.id === id) ?? null)} disabled={readOnly} />}
      next={<AppButton asChild><Link to="/app/ad/$id/edit" params={{ id: doc.project.id }}>Next: Edit <ChevronRight className="size-4" strokeWidth={1.7} /></Link></AppButton>}
      panel={
        <StudioPanel step="photos" title="Add your photos" description={`Each photo becomes a frame in your ${sizeLabel(doc.project.primary_format)} video.`}>
          <div className={cn(readOnly && "pointer-events-none opacity-60")}>
            <div
              onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDropping(true); } }}
              onDragLeave={() => setDropping(false)}
              onDrop={(e) => {
                if (!e.dataTransfer.files.length) return;
                e.preventDefault();
                setDropping(false);
                void addFiles(Array.from(e.dataTransfer.files));
              }}
              className={cn("rounded-[12px] border-[1.5px] border-dashed px-5 py-6 text-center transition-colors", dropping ? "border-ap-blue bg-ap-soft-blue" : "border-ap-hairline bg-ap-panel")}
            >
              <p className="text-[15px] font-semibold text-ap-ink">Drop photos here</p>
              <p className="mt-1 text-[13px] text-ap-muted">JPG, PNG or HEIC, up to {MAX} photos. Phone photos are fine.</p>
              <OutlineButton className="mt-3" disabled={uploading || frames.length >= MAX} onClick={() => inputRef.current?.click()}>
                {uploading ? "Adding…" : "Choose photos"}
              </OutlineButton>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPTED_IMAGE_TYPES.join(",")}
                className="hidden"
                onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void addFiles(f); }}
              />
            </div>

            <AppSectionLabel className="mt-6 mb-3">Your photos · {frames.length}</AppSectionLabel>
            <PictureTiles>
              {frames.map((f, i) => (
                <div
                  key={f.id}
                  draggable
                  onClick={() => player.seek(i)}
                  onDragStart={() => setDragFrom(i)}
                  onDragOver={(e) => { if (dragFrom !== null) { e.preventDefault(); setOver(i); } }}
                  onDragLeave={() => setOver(null)}
                  onDrop={(e) => { e.preventDefault(); if (dragFrom !== null && dragFrom !== i) reorder(dragFrom, i); setDragFrom(null); setOver(null); }}
                  onDragEnd={() => { setDragFrom(null); setOver(null); }}
                  className={cn(
                    pictureTileClass(player.frameIndex === i || (over === i && dragFrom !== i)), "group cursor-grab",
                    dragFrom === i && "opacity-50",
                  )}
                >
                  <FrameThumb doc={doc} index={i} format="5:4" images={images} version={version} width={200} className="pointer-events-none h-full w-full" />
                  <PictureBadge>{i + 1}</PictureBadge>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); remove(i); }}
                    aria-label={`Remove photo ${i + 1}`}
                    className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-ap-ink/75 text-ap-card opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <X className="size-3.5" strokeWidth={2} />
                  </button>
                </div>
              ))}
            </PictureTiles>
            <p className="mt-5 text-[13px] leading-normal text-ap-muted">The timeline below shows the same frames. Reorder them there with a frame's ⋯ menu; the order carries into Edit.</p>
            <input ref={replaceRef} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onReplaceFile(f); }} />
          </div>
        </StudioPanel>
      }
      stage={
        <>
          <StageBar label="Preview as"><StageSizes label="Preview as" value={player.format} onChange={player.setFormat} /></StageBar>
          <StudioCanvas ratio={ratioOf(player.format)} label={`${player.format} · ${px.width} × ${px.height}`}>
            <div className="grid h-full w-full place-items-center">{player.preview}</div>
          </StudioCanvas>
        </>
      }
      bottom={
        <StudioBottom playing={player.playing} onTogglePlay={player.toggle} time={player.time} total={player.total} disabled={!frames.length}
          frames={frames.length} onStart={() => player.seek(0)} onPrev={() => player.seek(player.frameIndex - 1)} onNext={() => player.seek(player.frameIndex + 1)} keys
          tools={!readOnly && frames.length < MAX ? <TimelineTool onClick={() => inputRef.current?.click()}><Plus className="size-3.5" strokeWidth={1.7} />Frame</TimelineTool> : undefined}>
          <FrameRail doc={doc} format={player.format} images={images} version={version} frameIndex={player.frameIndex} time={player.time} endSeconds={player.endSeconds} uploading={uploading}
            onSelect={player.seek} editable={!readOnly} onReorder={reorder} onDuplicate={duplicate} onReplacePhoto={replacePhoto} onRemovePhoto={removePhoto} onDelete={remove}
            onAdd={frames.length < MAX ? () => inputRef.current?.click() : undefined} />
        </StudioBottom>
      }
    />
  );
}
