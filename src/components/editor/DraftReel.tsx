import { Input } from "@/components/ui/input";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Pause, Play, RefreshCw, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { AppButton } from "@/components/app-ui";
import { RenderCanvas, useLoopTime } from "@/components/templates/TemplateRender";
import { draftReel } from "@/lib/stillframe/draft-reel.functions";
import { fitDraft, type DraftVariant } from "@/lib/stillframe/draft-reel";
import { frameWords } from "@/lib/stillframe/frame-text";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { ProjectWithFrames } from "@/lib/stillframe/types";
import { FORMAT_SIZE } from "@/render/formats";
import { checkFit } from "./fit-check";
import { cn } from "@/lib/utils";

const STEPS = ["Looking at your photos", "Writing three drafts", "Checking text fits every size"];

/** True when no photo has text the person wrote yet: the moment to offer a draft. */
export function reelHasNoOwnText(doc: EditorDoc) {
  return doc.frames.every((f) => { const w = frameWords(f, doc.project.primary_format); return !w.headline.trim() && !w.subline.trim(); });
}

/** Top-bar button; free plans open the shared upgrade prompt, like Suggest. */
export function DraftReelButton({ onOpen }: { onOpen: () => void }) {
  const locked = !usePlanAccess().canUse("ai_copy");
  return (
    <button type="button" onClick={locked ? () => openUpgrade("ai_copy") : onOpen} title={locked ? "Draft this reel · Paid plans" : "Draft this reel"}
      className="flex h-9 min-h-0 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[14px] text-ap-ink hover:bg-ap-panel">
      <Sparkles className="size-[18px]" strokeWidth={1.7} /><span className="hidden lg:inline">Draft this reel</span>
    </button>
  );
}

/** Calm offer shown once photos are in and nothing is written yet. */
export function DraftReelOffer({ projectId, onOpen, float }: { projectId: string; onOpen: () => void;
  /** Laptop studio: a pill in the canvas margin instead of a row, so the preview keeps its size. */
  float?: boolean }) {
  const key = `draft-offer-dismissed:${projectId}`;
  const [hidden, setHidden] = useState(true);
  const locked = !usePlanAccess().canUse("ai_copy");
  useEffect(() => { setHidden(localStorage.getItem(key) === "1"); }, [key]);
  if (hidden) return null;
  const dismiss = () => { localStorage.setItem(key, "1"); setHidden(true); };
  if (float) return (
    <div className="flex h-10 max-w-full items-center gap-2.5 rounded-full bg-ap-card py-1 pr-1.5 pl-4 text-[13px] shadow-ap-soft ring-1 ring-ap-hairline">
      <Sparkles className="size-4 shrink-0 text-ap-blue" strokeWidth={1.7} />
      <span className="min-w-0 flex-1 truncate text-ap-body">Draft this reel from your photos, in your brand's voice.{locked && <span className="text-ap-muted"> · Paid plans</span>}</span>
      <button type="button" data-tip="startDraft" onClick={() => { if (locked) openUpgrade("ai_copy"); else { dismiss(); onOpen(); } }} className="h-7 min-h-0 shrink-0 rounded-full bg-ap-blue px-3.5 text-[12.5px] font-semibold text-ap-card outline-hidden hover:bg-ap-blue-hover focus-visible:shadow-ap-focus">Draft</button>
      <button type="button" onClick={dismiss} className="h-7 min-h-0 shrink-0 rounded-full px-2.5 text-[12.5px] text-ap-muted outline-hidden hover:text-ap-ink focus-visible:shadow-ap-focus">Not now</button>
    </div>
  );
  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-ap-hairline bg-ap-card px-4 py-2 text-[14px]">
      <Sparkles className="size-4 shrink-0 text-ap-blue" strokeWidth={1.7} />
      <span className="min-w-0 flex-1 text-ap-body">Draft this reel from your photos: order, text and placement in your brand's voice.{locked && <span className="text-ap-muted"> · Paid plans</span>}</span>
      <AppButton size="sm" onClick={() => { if (locked) openUpgrade("ai_copy"); else { dismiss(); onOpen(); } }}>Draft</AppButton>
      <button type="button" onClick={dismiss} className="text-[14px] text-ap-muted hover:text-ap-ink">Not now</button>
    </div>
  );
}

type Ready = { variant: DraftVariant; doc: EditorDoc };

export function DraftReelDialog({ open, onOpenChange, doc, images, brand, onUse }: {
  open: boolean; onOpenChange: (v: boolean) => void; doc: EditorDoc; images: Map<string, HTMLImageElement>; brand: string;
  onUse: (variant: DraftVariant, replaceText: boolean) => void;
}) {
  const run = useServerFn(draftReel);
  const [note, setNote] = useState("");
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetsAt, setResetsAt] = useState<string | null>(null);
  const [raw, setRaw] = useState<DraftVariant[]>([]);
  const [replaceText, setReplaceText] = useState(false);
  const runId = useRef(0);
  const hasOwn = !reelHasNoOwnText(doc);

  const start = async () => {
    setStarted(true);
    const id = ++runId.current;
    setBusy(true); setError(null); setResetsAt(null); setRaw([]); setStep(0);
    const timer = setInterval(() => setStep((s) => Math.min(1, s + 1)), 4000);
    try {
      const res = await run({ data: { projectId: doc.project.id, brand, note } });
      if (id !== runId.current) return; // closed or restarted: the late answer is discarded
      if ("locked" in res) { onOpenChange(false); openUpgrade("ai_copy"); return; }
      setStep(2);
      if (res.error) setError(res.error);
      if (res.resetsAt) setResetsAt(res.resetsAt);
      setRaw(res.variants);
    } catch {
      if (id === runId.current) setError("Couldn't draft this reel right now. Please try again.");
    } finally {
      clearInterval(timer);
      if (id === runId.current) setBusy(false);
    }
  };

  useEffect(() => {
    if (open) { setNote(""); setStarted(false); setRaw([]); setError(null); setBusy(false); setResetsAt(null); }
    else runId.current++;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Same fit check as the timeline's amber dot, at every size this reel has.
  const ready = useMemo<Ready[]>(() => {
    const formats = new Set<string>(doc.project.formats);
    const check = (d: EditorDoc) => [...new Set(checkFit(d, images).filter((x) => formats.has(x.format)).map((x) => x.frame))];
    return raw.map((v) => fitDraft(doc, v, { replaceText }, check)).filter((r): r is Ready => !!r);
  }, [raw, doc, images, replaceText]);

  const noneFit = !busy && !error && raw.length > 0 && ready.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[min(1040px,calc(100vw-24px))] max-w-none overflow-y-auto rounded-[14px] p-5">
        <DialogTitle className="text-[19px] font-semibold text-ap-ink">Draft this reel</DialogTitle>
        <DialogDescription className="text-[14px] text-ap-muted">Three drafts from your photos, in your brand kit's style and voice. Photo framing stays as it is.</DialogDescription>
        <label className="block space-y-1 text-[14px] text-ap-body"><span>What is this reel about?</span><Input value={note} maxLength={200} disabled={busy} onChange={e => setNote(e.target.value)} className="text-[16px]" /></label>
        {!started && <AppButton onClick={() => void start()}>Draft</AppButton>}
        {busy && (
          <ol className="mt-2 space-y-2" aria-live="polite">
            {STEPS.map((s, i) => (
              <li key={s} className={cn("flex items-center gap-2 text-[14px]", i <= step ? "text-ap-ink" : "text-ap-faint")}>
                <span className={cn("size-2 rounded-full", i < step ? "bg-ap-blue" : i === step ? "animate-pulse bg-ap-blue" : "bg-ap-hairline")} />{s}
              </li>
            ))}
            <li className="pt-1 text-[13px] text-ap-muted">This usually takes 15 to 30 seconds.</li>
          </ol>
        )}
        {(error || noneFit) && !busy && (
          <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 rounded-[4px] border border-ap-hairline bg-ap-panel p-3 text-[14px] text-ap-body">
            <span className="flex-1">{error ?? "None of the drafts fit every size of this reel."} Your reel is unchanged.</span>
            {!resetsAt && <AppButton size="sm" variant="ghost" onClick={() => void start()}><RefreshCw className="size-4" strokeWidth={1.7} /> Try again</AppButton>}
          </div>
        )}
        {!busy && ready.length > 0 && (
          <>
            {hasOwn && (
              <label className="mt-1 flex w-fit items-center gap-2 text-[14px] text-ap-body">
                <Checkbox checked={replaceText} onCheckedChange={(v) => setReplaceText(v === true)} /> Replace my text
              </label>
            )}
            <div className="mt-2 grid gap-4 md:grid-cols-3">
              {ready.map((r, i) => <VariantCard key={i} ready={r} onUse={() => { onUse(r.variant, replaceText); onOpenChange(false); }} />)}
            </div>
            <div className="mt-1 flex justify-end">
              <button type="button" onClick={() => void start()} className="flex items-center gap-1.5 text-[14px] text-ap-blue hover:text-ap-blue-hover"><RefreshCw className="size-4" strokeWidth={1.7} /> New drafts</button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function VariantCard({ ready, onUse }: { ready: Ready; onUse: () => void }) {
  const [playing, setPlaying] = useState(false);
  const project = useMemo(() => ({ ...ready.doc.project, frames: ready.doc.frames }) as unknown as ProjectWithFrames, [ready.doc]);
  const time = useLoopTime(project, playing);
  const format = ready.doc.project.primary_format;
  const { width, height } = FORMAT_SIZE[format];
  return (
    <div className="flex flex-col gap-2 rounded-[4px] border border-ap-hairline bg-ap-card p-3">
      <div className="flex items-center justify-between"><span className="text-[15px] font-semibold text-ap-ink">{ready.variant.name}</span><span className="text-[13px] tabular-nums text-ap-muted">{ready.doc.frames.length} photos</span></div>
      <div className="relative mx-auto w-full max-w-[260px] overflow-hidden rounded-[4px] bg-ap-panel" style={{ aspectRatio: `${width} / ${height}` }}>
        <RenderCanvas project={project} format={format} time={time} />
        <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"} className="absolute bottom-2 left-2 grid size-9 place-items-center rounded-full bg-ap-card/90 text-ap-ink shadow">
          {playing ? <Pause className="size-4" strokeWidth={1.7} /> : <Play className="size-4" strokeWidth={1.7} />}
        </button>
      </div>
      <ol className="space-y-1 text-[13px] text-ap-body">
        {ready.variant.frames.filter((f) => f.headline || f.subline).slice(0, 6).map((f) => (
          <li key={f.photo} className="truncate"><span className="tabular-nums text-ap-muted">Photo {f.photo} · </span>{f.headline}{f.subline && <span className="text-ap-muted"> — {f.subline}</span>}</li>
        ))}
      </ol>
      {!!ready.variant.sublinesDropped?.length && (
        <p className="text-[12px] text-ap-muted">Photo{ready.variant.sublinesDropped.length === 1 ? "" : "s"} <span className="tabular-nums">{ready.variant.sublinesDropped.join(", ")}</span>: subline removed to fit</p>
      )}
      <AppButton className="mt-auto" onClick={onUse}>Use this draft</AppButton>
    </div>
  );
}
