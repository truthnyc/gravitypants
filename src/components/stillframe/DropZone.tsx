import { useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isAcceptedImage } from "@/lib/stillframe/media";
import { useCreateAdFromPhotos, useCreateAdFromTemplate, type Template, type UploadProgress } from "@/lib/stillframe/data";
import { StartFromDialog } from "@/components/templates/TemplateDialogs";
import { templateForExample } from "@/lib/site/example-template";
import { stashNewReelPhotos } from "@/lib/stillframe/new-reel";

/** Shared "new reel from photos" flow: optional template pick, upload, then open the editor. */
export function useNewAdFromPhotos() {
  const navigate = useNavigate();
  const createAd = useCreateAdFromPhotos();
  const fromTemplate = useCreateAdFromTemplate();
  const [pending, setPending] = useState<File[] | null>(null);
  const [uploads, setUploads] = useState<UploadProgress[]>([]);

  async function startFromFiles(files: File[]) {
    const images = files.filter(isAcceptedImage);
    if (!images.length) {
      toast.error("Please choose JPG, PNG, HEIC or WebP photos");
      return;
    }
    const exampleId = sessionStorage.getItem("gravity-pants:example");
    const example = exampleId ? templateForExample(exampleId) : null;
    if (example) {
      sessionStorage.removeItem("gravity-pants:example");
      void create(images, example);
    } else {
      // Every other start goes through the one New reel screen (kit, size and photos together).
      stashNewReelPhotos(images);
      navigate({ to: "/app/new" });
    }
  }

  async function create(images: File[], template: Template | null) {
    setPending(null);
    try {
      const id = template
        ? await fromTemplate.mutateAsync({ template, files: images, onProgress: setUploads })
        : await createAd.mutateAsync({ files: images, onProgress: setUploads });
      setUploads([]);
      navigate({ to: "/app/ad/$id/edit", params: { id } });
    } catch {
      setUploads([]);
      toast.error("Those photos could not be uploaded. Please try again.");
    }
  }

  const busy = createAd.isPending || fromTemplate.isPending;
  const dialog = (
    <StartFromDialog
      open={Boolean(pending)}
      count={pending?.length ?? 0}
      onCancel={() => setPending(null)}
      onPick={(t) => pending && void create(pending, t)}
    />
  );
  return { startFromFiles, busy, uploads, dialog };
}

/** Header "+ New reel": same flow as the drop zone's Choose Photos. */
export function NewAdButton({ className }: { className?: string }) {
  const { startFromFiles, busy, dialog } = useNewAdFromPhotos();
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className={className}>
        {busy ? "Uploading…" : "+ New reel"}
      </button>
      {dialog}
      <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void startFromFiles(files); }} />
    </>
  );
}

/** One-line drop hint for workspaces that already have a reel or two. */
export function DropHint() {
  const { startFromFiles, busy, dialog } = useNewAdFromPhotos();
  const [dragging, setDragging] = useState(false);
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); void startFromFiles(Array.from(e.dataTransfer.files)); }}
      className={cn("flex min-h-12 items-center justify-between gap-3 rounded-sm border border-dashed bg-card px-4 text-[14px] text-secondary-text", dragging ? "border-primary" : "border-placeholder-border")}
    >
      <span>Drop photos here to start a new reel</span>
      {busy ? <span>Uploading…</span> : <Link to="/app/new" className="font-medium text-ap-blue hover:underline">Choose photos</Link>}
      {dialog}
    </div>
  );
}

export function DropZone({ spacious = false }: { spacious?: boolean }) {
  const { startFromFiles, busy, uploads, dialog } = useNewAdFromPhotos();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        void startFromFiles(Array.from(event.dataTransfer.files));
      }}
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-sm border-2 border-dashed bg-card px-4 transition-colors sm:gap-8 sm:px-8 lg:flex lg:px-10",
        spacious ? "min-h-[150px] lg:min-h-[260px]" : "min-h-[140px] lg:min-h-[200px]",
        dragging ? "border-primary" : "border-placeholder-border",
      )}
    >
      <div className="flex shrink-0 items-center" aria-hidden="true">
        {["-8deg", "4deg", "-3deg"].map((rotation, index) => (
          <div
            key={rotation}
            className="h-[62px] w-[44px] rounded-sm bg-inspector shadow-card sm:h-[76px] sm:w-[58px]"
            style={{ transform: `rotate(${rotation})`, marginLeft: index ? -14 : 0 }}
          />
        ))}
      </div>

      <div className="min-w-0 flex-1 py-5 lg:py-8">
        <h2 className="text-[20px] font-bold lg:text-[28px]">New reel from photos</h2>
        <p className="mt-1 hidden text-[15px] text-secondary-text lg:block">Drop photos here, or</p>
        <Button
          asChild={!busy}
          className="mt-3 min-h-12 w-full text-[16px] sm:w-auto lg:mt-4 lg:min-h-10 lg:text-[14px]"
          size="main"
          disabled={busy}
        >
          {busy ? "Uploading…" : <Link to="/app/new">Choose Photos</Link>}
        </Button>

        {uploads.length > 0 && (
          <ul className="mt-5 max-w-[420px] space-y-2">
            {uploads.map((upload) => (
              <li key={upload.name}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[12px] text-secondary-text">{upload.name}</span>
                  <span className="nums text-[12px] text-secondary-text">
                    {Math.round(upload.progress * 100)}%
                  </span>
                </div>
                <div className="mt-1 h-[3px] overflow-hidden rounded-lg bg-control-fill">
                  <div
                    className="h-full bg-primary transition-[width] duration-300"
                    style={{ width: `${Math.max(upload.progress * 100, 4)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {dialog}

      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          void startFromFiles(files);
        }}
      />
    </div>
  );
}
