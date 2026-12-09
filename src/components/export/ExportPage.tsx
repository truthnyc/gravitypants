import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { KitAgainButton } from "@/components/templates/KitAgain";
import { TRIAL, planById } from "@/lib/stillframe/plans-config";
import { getSignupChoice } from "@/lib/stillframe/signup-choice";
import { AlertCircle, Check, CircleCheck, ChevronDown, ChevronLeft, ChevronRight, Code2, Download, Film, Image as ImageIcon, Plus, X } from "lucide-react";
import { AppButton, AppSectionLabel } from "@/components/app-ui";
import { SHOW_SHARE } from "@/lib/features";
import { ReelCard } from "@/components/app-ui/StepShell";
import { AdMenu, FrameStrip, StageBar, StageChip, StudioBottom, StudioCanvas, StudioPanel, StudioShell } from "@/components/app-ui/StudioLayout";
import { useReelPlayer } from "@/components/editor/ReelPreview";
import { zipSync } from "fflate";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { effectiveKit, useBrandKit, useBrandKits } from "@/lib/stillframe/data";
import { MEDIA_BUCKET } from "@/lib/stillframe/media";
import { deliverFile, downloadsBlockedHere, saveBlob, saveFromUrl } from "@/lib/stillframe/download";

const SAFARI_PREVIEW = "Safari doesn't allow downloads inside the editor preview. Open the preview in its own tab, or download from your live site.";
import { FontLoadError, registerCustomFonts } from "@/lib/stillframe/fonts";
import { nearestFormat, slugify } from "@/lib/stillframe/channels";
import { sizeIdOf, sizeLabel } from "@/lib/stillframe/main-size";
import { useSaveDoc } from "@/components/app-ui/AdPills";
import { CUSTOM_MAX, CUSTOM_MIN, CUSTOM_PRESETS, EXPORT_SIZES, PLATFORMS, customError, exportFileName, platformState, ratioLabel, sizeLabelForFile, togglePlatform, type SizeId } from "@/lib/stillframe/export-sizes";
import { formatSeconds, type Format, type Frame, type Project } from "@/lib/stillframe/types";
import { FORMAT_SIZE } from "@/render/formats";
import { hasExportableBackground } from "@/lib/stillframe/export-validation";
import { loadImages } from "@/render/images";
import { saveReelSummary } from "@/lib/reels/thumbnail";
import { placeholderPhotos, placeholderWarning } from "@/lib/stillframe/placeholder-text";
import { ensureFonts, layoutFrame, mediaPaths, renderAt, restTime, videoDuration, type BrandStyle } from "@/render/renderFrame";
import { exportHtml5 } from "@/render/exportHtml5";
import { safeClickUrl } from "@/render/html5-doc";
import { ExportCancelled, exportGif, exportMp4, isOutOfMemory, killFFmpeg, type GifColors, type RenderInput } from "@/render/exportMedia";
import { cn } from "@/lib/utils";
import { fetchExportStatus, useExportStatus, useRefreshBilling } from "@/lib/stillframe/billing";
import { ExportFooter } from "./ExportFooter";
import { ReferralNote } from "@/components/billing/ReferralCard";
import { KlaviyoDisconnect, KlaviyoSend } from "./KlaviyoSend";
import { Switch } from "@/components/ui/switch";
import { RadioGroup } from "@/components/ui/radio-group";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { PlanCards } from "@/components/billing/PlanCards";

import { DEFAULT_EXPORT_FORMATS, DEFAULT_VIDEO_FPS, DEFAULT_GIF_LOOP, DEFAULT_GIF_QUALITY, GIF_PRESETS, GIF_SIZE_OPTIONS, GIF_COLOR_OPTIONS, GIF_FPS_OPTIONS, VIDEO_FPS_OPTIONS, matchingGifPreset, estimateExportBytes, type GifSize, type GifPresetId } from "@/lib/stillframe/export-quality";
type Target = { key: string; name: string; ratio: string; format: Format; width: number; height: number; custom?: boolean };
type CustomRow = { id: string; w: string; h: string };
type FileRow = { sizeName: string; ratio: string; name: string; kind: "mp4" | "gif" | "html5"; job: string; width: number; height: number };
const num = (s: string) => (s.trim() === "" ? null : Number(s));
const rid = () => Math.random().toString(36).slice(2, 9);
type JobState = { progress: number; status: "waiting" | "working" | "done" | "error" | "cancelled"; blob?: Blob; note?: string };

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

function gifSize(w: number, h: number, size: GifSize) {
  if (size === "half") return { width: even(w / 2), height: even(h / 2) };
  if (size === "small") return { width: 480, height: even((480 * h) / w) };
  return { width: w, height: h };
}

/* ================================================================== page */

export function ExportPage({ project, frames }: { project: Project; frames: Frame[] }) {
  const { data: settings } = useBrandKit();
  const { data: kits } = useBrandKits();
  const kit = useMemo(() => (settings ? effectiveKit(settings, kits?.find((k) => k.id === project.brand_kit_id)) : settings), [settings, kits, project.brand_kit_id]);
  const brand = useMemo<BrandStyle>(
    () => ({ color: kit?.colors[0] ?? null, font: kit?.body_font ?? null, endCard: kit?.end_card ?? null }),
    [kit?.colors, kit?.body_font, kit?.end_card],
  );

  const [images, setImages] = useState<Map<string, HTMLImageElement> | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [fontError, setFontError] = useState<string | null>(null);
  const [fontRetry, setFontRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setFontsReady(false);
    setFontError(null);
    void (async () => {
      if (kit?.custom_fonts.length) await registerCustomFonts(kit.custom_fonts);
      const map = await loadImages(mediaPaths(project, frames));
      if (alive) setImages(map);
      await ensureFonts(frames, brand, true);
      if (!alive) return;
      setImages(map);
      setFontsReady(true);
    })().catch((error) => {
      if (alive) setFontError(error instanceof FontLoadError ? error.message : "Couldn't prepare this reel. Check your connection and retry.");
    });
    return () => {
      alive = false;
    };
  }, [project, frames, brand, kit?.custom_fonts, fontRetry]);

  // Export sizes always include the reel's main size.
  const mainId = sizeIdOf(project.primary_format) as SizeId;
  const [selected, setSelected] = useState<Set<SizeId>>(() => new Set([mainId]));
  useEffect(() => { setSelected((s) => (s.has(mainId) ? s : new Set([...s, mainId]))); }, [mainId]);
  const [customs, setCustoms] = useState<CustomRow[]>([]);
  const [customOn, setCustomOn] = useState(false);
  const [mp4, setMp4] = useState(DEFAULT_EXPORT_FORMATS.mp4);
  const { canUse, isSuccess: accessReady } = usePlanAccess();
  const [gif, setGif] = useState(DEFAULT_EXPORT_FORMATS.gif);
  useEffect(() => { if (accessReady && !canUse("gif")) setGif(false); }, [accessReady]); // eslint-disable-line react-hooks/exhaustive-deps
  const [html5, setHtml5] = useState(false);
  const [clickUrl, setClickUrl] = useState("");
  const [fps, setFps] = useState(DEFAULT_VIDEO_FPS);
  const [gSize, setGSize] = useState<GifSize>(DEFAULT_GIF_QUALITY.size);
  const [gColors, setGColors] = useState<GifColors>(DEFAULT_GIF_QUALITY.colors);
  const [gFps, setGFps] = useState(DEFAULT_GIF_QUALITY.fps);
  const [gLoop, setGLoop] = useState<"forever" | "once">(DEFAULT_GIF_LOOP);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const gifPreset = matchingGifPreset({ size: gSize, colors: gColors, fps: gFps });
  const applyGifPreset = (id: GifPresetId) => {
    const preset = GIF_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setGSize(preset.size); setGColors(preset.colors); setGFps(preset.fps);
  };
  const qualitySummary = [mp4 && `${fps === 24 ? "Film" : fps === 60 ? "Smooth" : "Standard"} ${fps} fps`, gif && (gifPreset ? `GIF ${gifPreset === "small" ? "small file" : gifPreset}` : `GIF ${gSize} · ${gColors} · ${gFps} fps`)].filter(Boolean).join(" · ");

  const validCustoms = useMemo(
    () => (customOn ? customs.flatMap((c) => {
      const w = num(c.w), h = num(c.h);
      if (w == null || h == null || customError(w, h)) return [];
      return [{ w: even(w), h: even(h) }];
    }) : [])
      .filter((c, i, a) => a.findIndex((x) => x.w === c.w && x.h === c.h) === i && !EXPORT_SIZES.some((s) => selected.has(s.id) && s.width === c.w && s.height === c.h)),
    [customs, customOn, selected],
  );
  const targets: Target[] = useMemo(() => {
    const list: Target[] = EXPORT_SIZES.filter((s) => selected.has(s.id)).map((s) => ({
      key: s.id, name: s.name, ratio: s.ratio, format: s.layout, width: s.width, height: s.height,
    }));
    for (const c of validCustoms) list.push({ key: `c${c.w}x${c.h}`, name: `${c.w}×${c.h}`, ratio: ratioLabel(c.w, c.h), format: nearestFormat(c.w, c.h), width: c.w, height: c.h, custom: true });
    return list;
  }, [selected, validCustoms]);

  const base = slugify(project.name);
  const { files, jobs } = useMemo(() => {
    const files: FileRow[] = [];
    const jobs = new Map<string, { kind: "mp4" | "gif" | "html5"; format: Format; width: number; height: number }>();
    for (const t of targets) {
      if (mp4) {
        const job = `mp4:${t.width}x${t.height}:${t.format}`;
        jobs.set(job, { kind: "mp4", format: t.format, width: t.width, height: t.height });
        files.push({ sizeName: t.name, ratio: t.ratio, name: exportFileName(base, t.width, t.height, "mp4"), kind: "mp4", job, width: t.width, height: t.height });
      }
      if (gif) {
        const s = gifSize(t.width, t.height, gSize);
        const job = `gif:${s.width}x${s.height}:${t.format}`;
        jobs.set(job, { kind: "gif", format: t.format, ...s });
        files.push({ sizeName: t.name, ratio: t.ratio, name: exportFileName(base, t.width, t.height, "gif"), kind: "gif", job, width: s.width, height: s.height });
      }
      if (html5 && canUse("html5") && t.key === mainId) {
        const job = `html5:${t.width}x${t.height}:${t.format}`;
        jobs.set(job, { kind: "html5", format: t.format, width: t.width, height: t.height });
        files.push({ sizeName: t.name, ratio: t.ratio, name: exportFileName(base, t.width, t.height, "zip"), kind: "html5", job, width: t.width, height: t.height });
      }
    }
    return { files, jobs };
  }, [targets, mp4, gif, html5, gSize, base, mainId, canUse]);

  const seconds = videoDuration(project, frames, brand);
  const videos = files.filter((f) => f.kind === "mp4").length;
  const gifs = files.length - videos;

  /* ---------------- safeguards */
  const issues = useMemo(() => {
    const out: { frame: number; text: string; blocking: boolean; format?: Format; text_off?: boolean }[] = [];
    frames.forEach((f, i) => {
      if (!hasExportableBackground(f.photo)) out.push({ frame: i, text: "Add a photo or choose a background colour for this frame.", blocking: true });
    });
    if (!images || typeof OffscreenCanvas === "undefined") return out;
    const formats = [...new Set(targets.map((t) => t.format))];
    const { ctx } = { ctx: new OffscreenCanvas(8, 8).getContext("2d") as unknown as CanvasRenderingContext2D };
    for (const format of formats) {
      const { width: W, height: H } = FORMAT_SIZE[format];
      frames.forEach((_, i) => {
        const l = layoutFrame(ctx, project, frames, i, format, W, H, images);
        const s = l.safe;
        const outside = (b: { x: number; y: number; w: number; h: number } | null) =>
          b && (b.x < s.x - 2 || b.y < s.y - 2 || b.x + b.w > s.x + s.w + 2 || b.y + b.h > s.y + s.h + 2);
        const bad = [outside(l.headline) && "headline", outside(l.subline) && "subline", outside(l.logo) && "logo"].filter(Boolean);
        if (bad.length) out.push({ frame: i, text: `The ${bad.join(" and ")} runs past the safe edge in ${format}. Try a smaller size.`, blocking: false, format, text_off: !!(outside(l.headline) || outside(l.subline)) });
      });
    }
    return out;
  }, [frames, images, targets, project]);
  const blocked = issues.some((i) => i.blocking);
  const cropWarn = useMemo(() => new Set(issues.filter((i) => i.text_off).map((i) => i.format)), [issues]);

  /* ---------------- export run */
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<Record<string, JobState>>({});
  const [running, setRunning] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);

  const { data: exportStatus } = useExportStatus();
  const refreshBilling = useRefreshBilling();
  const [planSheet, setPlanSheet] = useState<string | null>(null);
  const [lastTrial, setLastTrial] = useState(false);
  const [preferredPlan, setPreferredPlan] = useState<string | null>(null);
  useEffect(() => { void supabase.auth.getUser().then(({ data }) => {
    if (data.user) {
      const choice = getSignupChoice(data.user.id);
      setPreferredPlan(choice ? `${planById(choice.plan).name} ${choice.billing}` : null);
    }
  }); }, []);
  const watermark = useRef(false);

  const start = async () => {
    if (!images || !files.length) return;
    // Server-side check right before starting.
    try {
      const st = await fetchExportStatus();
      if (!st.allowed) {
        void refreshBilling();
        setPlanSheet(st.reason ?? "no_plan");
        return;
      }
      watermark.current = !!st.watermark;
    } catch {
      toast.error("Couldn't check your plan. Please try again.");
      return;
    }
    const ac = new AbortController();
    abort.current = ac;
    setState(Object.fromEntries([...jobs.keys()].map((k) => [k, { progress: 0, status: "waiting" as const }])));
    setOpen(true);
    setRunning(true);
    // Keep the screen awake while exporting; ignore if unsupported or refused.
    type Lock = { release: () => Promise<void> };
    const holder: { lock: Lock | null } = { lock: null };
    const wake = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Lock> } }).wakeLock;
        if (wl && document.visibilityState === "visible") holder.lock = await wl.request("screen");
      } catch {
        holder.lock = null;
      }
    };
    const onVis = () => void (document.visibilityState === "visible" && wake());
    document.addEventListener("visibilitychange", onVis);
    await wake();
    try {
      await runJobs(ac);
    } catch (error) {
      const note = error instanceof FontLoadError ? error.message : "Couldn't prepare this export. Please try again.";
      setFontError(note);
      setState(Object.fromEntries([...jobs.keys()].map((k) => [k, { progress: 0, status: "error" as const, note }])));
      toast.error(note);
    } finally {
      setRunning(false);
      document.removeEventListener("visibilitychange", onVis);
      void holder.lock?.release().catch(() => undefined);
    }
  };

  const runJobs = async (ac: AbortController) => {
    if (!images) return;
    if (kit?.custom_fonts.length) await registerCustomFonts(kit.custom_fonts);
    await ensureFonts(frames, brand, true);
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    let counted = false;
    const ws = project.workspace_id;
    let totalBytes = 0;
    const track = (patch: Record<string, unknown>) =>
      void (supabase.from("exports" as never) as unknown as { upsert: (v: unknown, o: unknown) => Promise<unknown> }).upsert(
        { workspace_id: ws, project_id: project.id, stamp, ...patch },
        { onConflict: "workspace_id,stamp" },
      );
    track({
      status: "running",
      channels: [...new Set(files.map((f) => f.name.replace(/\.(mp4|gif|zip)$/i, "")))],
      formats: [...new Set([...jobs.values()].map((j) => j.kind.toUpperCase()))],
    });
    let failure: string | null = null;
    const doneFiles: { name: string; blob: Blob }[] = [];
    const set = (k: string, s: Partial<JobState>) => setState((prev) => ({ ...prev, [k]: { ...prev[k]!, ...s } }));

    for (const [key, job] of jobs) {
      if (ac.signal.aborted) break;
      set(key, { status: "working" });
      const input: RenderInput = { project, frames, brand, images, format: job.format, width: job.width, height: job.height, watermark: watermark.current };
      const onProgress = (p: number) => set(key, { progress: p });
      try {
        let blob: Blob;
        let note: string | undefined;
        if (job.kind === "mp4") blob = await exportMp4(input, fps, ac.signal, onProgress);
        else if (job.kind === "html5") blob = await exportHtml5(input, { clickUrl: safeClickUrl(clickUrl), loops: gLoop === "once" ? 1 : 0, title: project.name, customFonts: kit?.custom_fonts ?? [] }, ac.signal, onProgress);
        else {
          const opts = { fps: gFps, colors: gColors, loop: gLoop };
          try {
            blob = await exportGif(input, opts, ac.signal, onProgress);
          } catch (e) {
            if (!isOutOfMemory(e) || gSize !== "full") throw e;
            killFFmpeg();
            note = "This GIF was too big for your browser, so it was saved at half size.";
            set(key, { progress: 0, note });
            blob = await exportGif({ ...input, width: even(job.width / 2), height: even(job.height / 2) }, opts, ac.signal, onProgress);
          }
        }
        set(key, { status: "done", progress: 1, blob, ...(note ? { note } : {}) });
        for (const f of files.filter((f) => f.job === key)) doneFiles.push({ name: f.name, blob });
        totalBytes += blob.size * files.filter((f) => f.job === key).length;
        if (!counted) {
          // Count this export once, after the first file is finished; the server refuses if not allowed.
          const { data: ok } = await supabase.rpc("record_export", { _ws: ws, _project: project.id, _stamp: stamp });
          void refreshBilling();
          if (!ok) {
            ac.abort();
            set(key, { status: "error", note: "This file wasn't saved — your plan doesn't allow more exports right now." });
            setPlanSheet("limit_reached");
            break;
          }
          counted = true;
          if (exportStatus?.trial && !exportStatus.extras && (exportStatus.used ?? 0) + 1 >= (exportStatus.limit ?? 3)) {
            const seenKey = `sf-last-trial-seen:${ws}`;
            if (!localStorage.getItem(seenKey)) { localStorage.setItem(seenKey, "1"); setLastTrial(true); }
          }
        }
        for (const f of files.filter((f) => f.job === key)) {
          // Saved copies feed Your exports, the Directory, Showcase and Examples, so wait and retry rather than fail silently.
          const path = `${ws}/exports/${project.id}/${stamp}/${f.name}`;
          let saved = false;
          for (let attempt = 0; attempt < 3 && !saved; attempt++) {
            const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, { contentType: blob.type, upsert: true });
            saved = !error;
            if (error) console.error("Export save failed", error.message);
          }
          if (saved) setHistoryVersion((v) => v + 1);
          else toast.error("Your file downloaded, but we couldn't save a copy to your account. Export again to share it.");
        }
      } catch (e) {
        if (e instanceof ExportCancelled || ac.signal.aborted) set(key, { status: "cancelled" });
        else {
          console.error(e);
          failure = e instanceof Error ? e.message : String(e);
          set(key, { status: "error", note: job.kind === "html5" ? "Something went wrong making this banner. Check your connection and try again." : job.kind === "mp4" ? "Something went wrong making this video. Try again, or try on a computer." : "Something went wrong making this file. Try again, or pick a smaller GIF size." });
        }
      }
    }
    track({ status: failure ? "failed" : counted ? "done" : "cancelled", error: failure, total_bytes: totalBytes });
    if (counted && images) void saveReelSummary({ ws, project, frames, brand, images, stamp, files, jobs });
    // A single finished file downloads straight away — no extra click needed.
    if (!ac.signal.aborted && doneFiles.length === 1 && files.length === 1 && !downloadsBlockedHere()) saveBlob(doneFiles[0]!.blob, doneFiles[0]!.name);
    setState((prev) =>
      Object.fromEntries(Object.entries(prev).map(([k, v]) => [k, v.status === "waiting" || v.status === "working" ? { ...v, status: "cancelled" } : v])),
    );
    setRunning(false);
  };

  const cancel = () => {
    abort.current?.abort();
    killFFmpeg();
  };

  const [moreSizes, setMoreSizes] = useState(false);
  const [pulse, setPulse] = useState<Set<SizeId>>(new Set());
  const changeSizes = (next: Set<SizeId>) => {
    next = new Set([...next, mainId]);
    const added = new Set([...next].filter((s) => !selected.has(s)));
    setSelected(next);
    if (added.size) { setPreviewKey([...added][0] ?? null); setPulse(added); window.setTimeout(() => setPulse(new Set()), 700); }
  };
  const toggleSize = (id: SizeId) => {
    const n = new Set(selected);
    if (id === mainId) return;
    if (n.has(id)) n.delete(id); else n.add(id);
    changeSizes(n);
  };

  const [placeholderCheck, setPlaceholderCheck] = useState<number[] | null>(null);
  const navigate = useNavigate();
  const player = useReelPlayer({ project, frames });
  const saveDoc = useSaveDoc({ project, frames });
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const previewT = targets.find((t) => t.key === previewKey) ?? targets[0] ?? { key: "4x5", name: "Portrait", ratio: "4:5", format: "4:5" as Format, width: 1080, height: 1350 };
  const doneCount = files.filter((f) => state[f.job]?.blob).length;
  const ready = open && !running && doneCount > 0;
  const overall = files.length ? files.reduce((n, f) => n + (state[f.job]?.progress ?? 0), 0) / files.length : 0;
  void videos; void gifs;
  const exportButton = (<>
    <Dialog open={!!placeholderCheck} onOpenChange={(o) => !o && setPlaceholderCheck(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Some slides still have placeholder text</DialogTitle>
          <DialogDescription>{placeholderCheck ? `${placeholderWarning(placeholderCheck)} Viewers will see it exactly as written.` : ""}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <AppButton variant="ghost" onClick={() => { setPlaceholderCheck(null); void navigate({ to: "/app/ad/$id/edit", params: { id: project.id } }); }}>Fix text</AppButton>
          <AppButton onClick={() => { setPlaceholderCheck(null); void start(); }}>Export anyway</AppButton>
        </div>
      </DialogContent>
    </Dialog>
    <AppButton size="lg" disabled={!files.length || blocked || !images || !fontsReady || running} onClick={() => exportStatus && !exportStatus.allowed ? setPlanSheet(exportStatus.reason ?? "no_plan") : placeholderPhotos(frames, targets.map((t) => t.format)).length ? setPlaceholderCheck(placeholderPhotos(frames, targets.map((t) => t.format))) : void start()}>
      {!files.length ? "Choose a size" : running ? "Exporting…" : `Export ${files.length} ${files.length === 1 ? "file" : "files"}`}
    </AppButton>
  </>);
  const remainingSummary = [
    exportStatus?.limit != null ? exportStatus.trial
      ? `Free · ${Math.max(0, exportStatus.limit - (exportStatus.used ?? 0))} of ${exportStatus.limit} exports left`
      : `${Math.max(0, exportStatus.limit - (exportStatus.used ?? 0))} of ${exportStatus.limit} exports left this month` : null,
    exportStatus?.extras ? `Plus ${exportStatus.extras} extra ${exportStatus.extras === 1 ? "export" : "exports"} that never expire` : null,
  ].filter(Boolean).join(" · ");

  const doc = { project, frames };
  const ratioOf = (t: { width: number; height: number }) => t.width / t.height;
  const nextButton = ready
    ? (SHOW_SHARE
      ? <AppButton asChild><Link to="/app/ad/$id/share" params={{ id: project.id }}>Next: Share <ChevronRight className="size-4" strokeWidth={1.7} /></Link></AppButton>
      : <AppButton asChild><Link to="/app/reels">Done</Link></AppButton>)
    : exportButton;
  const footer = ready ? undefined : (
    <ExportFooter files={files.map((file) => ({ ...file, estimatedBytes: estimateExportBytes(file.kind, file.width, file.height, seconds, file.kind === "gif" ? gFps : fps, gColors) }))} sizeNames={targets.map((t) => t.name)} formats={[mp4 && "MP4", gif && "GIF", html5 && "HTML5"].filter((v): v is string => !!v)} seconds={seconds} remaining={remainingSummary} action={null} />
  );

  return (
    <StudioShell
      className="ap-export"
      adId={project.id}
      step="export"
      title={{ name: project.name, status: "saved" }}
      menu={<AdMenu doc={doc} set={saveDoc} exports={<PreviousExports projectId={project.id} workspaceId={project.workspace_id} version={historyVersion} />} />}
      next={nextButton}
      stage={
        <>
          <StageBar label={ready ? "Exported" : "Previewing"}>
            {targets.map((t) => (
              <StageChip key={t.key} on={t.key === previewT.key} onClick={() => setPreviewKey(t.key)}>{ready && <Check className="size-3.5 text-ap-green" strokeWidth={2} />}{t.name} {t.ratio}</StageChip>
            ))}
          </StageBar>
          <StudioCanvas ratio={ratioOf(previewT)} label={`${previewT.ratio} · ${previewT.width} × ${previewT.height}`}
            overlay={ready ? <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg bg-ap-card px-2.5 py-1 text-[12px] font-medium text-ap-ink shadow-ap-soft inline-flex items-center gap-1.5"><CircleCheck className="size-4 text-ap-blue" strokeWidth={1.7} />Exported</span> : undefined}>
            <ExportStage target={previewT} time={player.time} project={project} frames={frames} brand={brand} images={images} />
          </StudioCanvas>
        </>
      }
      bottom={
        <StudioBottom playing={player.playing} onTogglePlay={player.toggle} time={player.time} total={player.total}
          right={<span>Read-only here · <Link to="/app/ad/$id/edit" params={{ id: project.id }} className="text-ap-blue hover:text-ap-blue-hover">Edit frames</Link></span>}>
          <FrameStrip doc={doc} format={previewT.format} images={player.images} version={player.version} current={player.frameIndex} onSelect={player.seek} />
        </StudioBottom>
      }
      panel={
    <StudioPanel step="export" title={ready ? "Your files are ready" : "Where will this reel play?"} footer={footer}>
      {ready ? (
        <>
          <p className="mb-4 text-[14px] leading-normal text-ap-body">Download them one by one or all together. Files stay in Exports for 30 days, where GIFs can also be sent to Klaviyo.</p>
          <FileList files={files} state={state} />
          <div className="mt-4 flex flex-wrap gap-2">
            {doneCount > 1 && <AppButton onClick={() => { if (downloadsBlockedHere()) { toast.error(SAFARI_PREVIEW); return; } void zipAll(files, state, `${base}.zip`); }}><Download className="size-4" strokeWidth={1.7} /> Download all</AppButton>}
            <AppButton variant="ghost" onClick={() => setOpen(false)}>Export more sizes</AppButton>
          </div>
          <div className="mt-3"><ReferralNote /></div>
          {SHOW_SHARE && <div className="mt-6 flex flex-col gap-4 rounded-[18px] bg-ap-soft-blue p-5 sm:flex-row sm:items-center">
            <div className="flex-1">
              <b className="mb-1 block text-[17px]">Share it to the Directory</b>
              <p className="text-[14px] leading-normal text-ap-body">Let people find this reel in Gravity Pants search and on your brand page. It's optional and takes a minute.</p>
            </div>
          </div>}
        </>
      ) : (
        <>
          <p className="mb-5 text-[14px] text-ap-body">Your main size is ready. Add other sizes if you need them.</p>
          <PlatformPills selected={selected} onChange={changeSizes} />
          <div className="flex flex-col gap-2">
            {EXPORT_SIZES.filter((s) => s.id === mainId).map((s) => (
              <SizeCard key={s.id} size={s} selected main pulse={false} onClick={() => undefined} project={project} frames={frames} brand={brand} images={images} />
            ))}
            <p className="mt-3 mb-0.5 text-[12px] font-semibold text-ap-badge"><span>Also export</span> · auto-adapted from {sizeLabel(project.primary_format)}</p>
            {[...EXPORT_SIZES.filter((s) => s.id !== "5x4"), ...EXPORT_SIZES.filter((s) => s.id === "5x4")].filter((s) => s.id !== mainId).map((s) => (
              <SizeCard key={s.id} size={s} selected={selected.has(s.id)} warn={selected.has(s.id) && cropWarn.has(s.layout)} pulse={pulse.has(s.id)} onClick={() => toggleSize(s.id)} project={project} frames={frames} brand={brand} images={images} />
            ))}
          </div>
          <Collapsible open={moreSizes} onOpenChange={setMoreSizes} className="mt-2">
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="h-7 px-1 text-[13px] font-normal text-ap-blue hover:text-ap-blue-hover">Custom Size <ChevronDown className={cn("size-3", moreSizes && "rotate-180")} strokeWidth={1.7} /></Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 space-y-2">
              <CustomSizes on={customOn} setOn={setCustomOn} rows={customs} setRows={setCustoms} />
            </CollapsibleContent>
          </Collapsible>

          {issues.length > 0 && (
            <div className="mt-5 space-y-2">
              {issues.map((iss, i) => (
                <div key={i} className="flex items-center gap-3 rounded-[14px] border border-ap-hairline p-3">
                  <IssueThumb project={project} frames={frames} index={iss.frame} images={images} brand={brand} />
                  <AlertCircle className={cn("size-4 shrink-0", iss.blocking ? "text-destructive" : "text-ap-muted")} strokeWidth={1.7} />
                  <p className="flex-1 text-[13px]"><span className="font-semibold nums">Frame {iss.frame + 1}</span> · {iss.text}</p>
                  <AppButton asChild variant="ghost" size="sm"><Link to="/app/ad/$id/edit" params={{ id: project.id }}>Fix in editor</Link></AppButton>
                </div>
              ))}
            </div>
          )}

          <AppSectionLabel className="mt-7 mb-2.5">Save as</AppSectionLabel>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <FormatCard on={mp4} onClick={() => setMp4((v) => !v)} icon={<Film className="size-4" strokeWidth={1.7} />} title="Video MP4" sub="Motion and sound" />
            <FormatCard on={gif} onClick={() => (gif || canUse("gif") ? setGif((v) => !v) : openUpgrade("gif"))} icon={<ImageIcon className="size-4" strokeWidth={1.7} />} title="Animated GIF" sub="Plays anywhere, no sound" />
            <FormatCard on={html5} onClick={() => (html5 || canUse("html5") ? setHtml5((v) => !v) : openUpgrade("html5"))} icon={<Code2 className="size-4" strokeWidth={1.7} />} title="HTML5" sub="Business and Team, .zip" />
          </div>
          {html5 && (
            <div className="mt-3">
              <label htmlFor="html5-click" className="mb-1 block text-[13px] font-medium">Banner link</label>
              <Input id="html5-click" type="url" inputMode="url" placeholder="https://yourshop.com" value={clickUrl} onChange={(e) => setClickUrl(e.target.value)} maxLength={500} data-cta="export-html5-link" />
              <p className="mt-1 text-[12px] text-ap-muted">Where people go when they tap the banner. Ad platforms can replace it.</p>
              <p className="mt-3 text-[12px] text-ap-muted">One HTML5 version of your edited reel, in its main size.</p>
            </div>
          )}

          <QualitySettings {...{ mp4, gif, fps, setFps, gSize, setGSize, gColors, setGColors, gFps, setGFps, gLoop, setGLoop, qualityOpen, setQualityOpen, advancedOpen, setAdvancedOpen, gifPreset, applyGifPreset, qualitySummary }} />

          <div className="mt-2">
            {exportStatus?.trial && !exportStatus.watermark && <p className="mt-1 text-[13px] font-medium text-ap-blue">Your first reel is on us — no watermark.</p>}
            {exportStatus?.watermark && (
              <p className="mt-1 text-[13px] text-ap-muted">
                This export will carry a small Gravity Pants mark.{" "}
                <button type="button" className="font-medium text-ap-blue hover:underline" onClick={() => setPlanSheet("no_plan")}>Remove the watermark — Simple, $35/month</button>
              </p>
            )}
            {lastTrial && (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[4px] border border-ap-hairline bg-ap-inner p-3" role="status">
                <p className="text-[14px]">That was your last trial export. Your reels and brand kit stay saved.</p>
                <Link to="/pricing" data-cta="trial-choose-plan" className="rounded-lg bg-ap-blue px-3 py-1.5 text-[14px] font-medium text-ap-card hover:bg-ap-blue-hover">Choose a plan</Link>
              </div>
            )}
            {running && (
              <div className="mt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-ap-inner"><div className="h-full bg-ap-blue transition-[width]" style={{ width: `${overall * 100}%` }} /></div>
                <p className="mt-1.5 text-[12px] text-ap-muted">Making your files… Keep this tab open until everything is done.</p>
              </div>
            )}

          </div>
          {running && <div className="mt-3"><FileList files={files} state={state} /></div>}
          {open && !running && !doneCount && <p className="mt-3 text-[13px] text-destructive">No files were made. Try again, or pick a smaller GIF size.</p>}
          {fontError && <div role="alert" className="mt-3 text-[13px] text-destructive"><p>{fontError}</p><Button variant="plain" className="mt-2" onClick={() => setFontRetry((v) => v + 1)}>Retry loading fonts</Button></div>}
          {blocked && <p className="mt-3 text-[12px] text-destructive">Every frame needs a photo or a background colour to export.</p>}

          <div className="mt-4 flex items-center justify-between gap-3">
            <KitAgainButton adId={project.id} templateId={project.template_id} />
            {running && <AppButton variant="ghost" size="lg" onClick={cancel}>Cancel</AppButton>}
          </div>
        </>
      )}

      <Dialog open={!!planSheet} onOpenChange={(o) => !o && setPlanSheet(null)}>
        <DialogContent className="max-w-[900px]">
          <DialogHeader>
            <DialogTitle>{planSheet === "limit_reached" ? (exportStatus?.trial ? `You've used your ${TRIAL.exports} Free exports` : "You've used this month's exports") : planSheet === "payment_problem" ? "There's a problem with your payment" : "Choose a plan"}</DialogTitle>
            <DialogDescription>
              {planSheet === "limit_reached"
                ? (exportStatus?.trial ? `Your ${TRIAL.exports} Free exports are used. Choose a plan to keep exporting without a watermark.` : "Your monthly exports are used up. Move up a plan, or buy a pack of 5, 10 or 20 extra exports on the Billing page — they never expire.")
                : planSheet === "payment_problem"
                  ? "We couldn't take your last payment. Update your card in Manage Billing to keep exporting."
                   : `Your ${TRIAL.exports} Free exports are used. Your reels and brand kit are saved and you can keep editing — choose a plan to keep exporting without a watermark.${preferredPlan ? ` You selected ${preferredPlan} when you joined.` : ""}`}
            </DialogDescription>
          </DialogHeader>
          <PlanCards compact />
          <p className="text-center text-[14px] text-secondary-text">
            <Link to="/pricing" className="text-primary">Compare all plans</Link>
          </p>
        </DialogContent>
      </Dialog>
    </StudioPanel>
      }
    />
  );
}

/* ================================================================== pieces */

function MiniRender({ project, frames, brand, images, format, width, index = 0, w: outW, h: outH }: { project: Project; frames: Frame[]; brand: BrandStyle; images: Map<string, HTMLImageElement> | null; format: Format; width: number; index?: number; w?: number; h?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const s = outW && outH ? { width: outW, height: outH } : FORMAT_SIZE[format];
  const W = Math.round(width * 2);
  const H = Math.round((W * s.height) / s.width);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx || !images) return;
    renderAt(ctx, project, frames, format, restTime(frames, index), { width: W, height: H, images, brand });
  }, [project, frames, brand, images, format, W, H, index]);
  return <canvas ref={ref} width={W} height={H} className="max-w-full rounded-[2px] bg-control-fill" style={{ width, height: H / 2 }} />;
}

/** Left preview: the reel drawn by renderAt at the chosen size's shape. */
function ExportStage({ target, time, project, frames, brand, images }: { target: Target; time: number; project: Project; frames: Frame[]; brand: BrandStyle; images: Map<string, HTMLImageElement> | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Like the editor Stage: draw at on-screen size x pixel ratio so logos and text stay sharp on retina screens.
  const [cssW, setCssW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setCssW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dpr = typeof window === "undefined" ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const base = Math.min(1, 900 / Math.max(target.width, target.height)) * target.width;
  const W = Math.round(cssW ? cssW * dpr : base);
  const H = Math.round((W * target.height) / target.width);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx || !images) return;
    renderAt(ctx, project, frames, target.format, time, { width: W, height: H, images, brand });
  }, [project, frames, brand, images, target.format, W, H, time]);
  const wide = target.width >= target.height;
  return (
    <>
      <div className="flex h-full w-full items-center justify-center">
        <canvas
          ref={ref}
          width={W}
          height={H}
          className="ap-stage-shape rounded-[4px] bg-ap-inner shadow-ap-soft"
          style={{ aspectRatio: `${target.width} / ${target.height}`, width: wide ? "100%" : "auto", height: wide ? "auto" : "100%", maxWidth: "100%", maxHeight: "100%" }}
        />
      </div>
    </>
  );
}

function SizeCard({ size, selected, pulse, onClick, main, warn, ...r }: {
  size: (typeof EXPORT_SIZES)[number]; selected: boolean; pulse: boolean; onClick: () => void; main?: boolean; warn?: boolean;
  project: Project; frames: Frame[]; brand: BrandStyle; images: Map<string, HTMLImageElement> | null;
}) {
  const ratio = size.width / size.height;
  const thumbW = ratio >= 1 ? 30 : 30 * ratio;
  const platforms = [...new Set(size.uses.flatMap((u) => u.platforms))]
    .map((id) => PLATFORMS.find((p) => p.id === id)?.name).filter(Boolean).slice(0, 3);
  const useText = platforms.length ? platforms.join(", ") : "Website, Facebook, LinkedIn";
  return (
    <label
      className={cn("relative flex cursor-pointer h-auto min-h-16 w-full items-center justify-start gap-3 whitespace-normal rounded-lg border p-2.5 text-left", selected ? "border-ap-blue bg-ap-soft-blue hover:bg-ap-soft-blue" : "border-ap-hairline bg-ap-card hover:bg-ap-panel", pulse && "ap-pulse")}>
      <input type="checkbox" checked={selected} disabled={main} onChange={onClick} aria-label={`${size.name} ${size.ratio}${main ? ", main size" : ""}`} className="ap-export-card-input" />
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-ap-panel">
        <MiniRender {...r} format={size.layout} width={thumbW} w={size.width} h={size.height} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-[14px] font-semibold">{size.name}</span>
          <span className="text-[14px] font-normal text-ap-muted nums">{size.ratio}</span>
          {main && <span className="text-[11px] font-medium text-ap-blue">● Main size</span>}
          {warn && <span className="rounded-md bg-ap-amber-soft px-1.5 text-[11px] font-medium text-ap-amber">Check crop</span>}
        </span>
        <span className="mt-0.5 block truncate text-[12px] font-normal text-ap-muted" title={useText}>
          <span className="mr-2 text-ap-subhead nums">{size.width}×{size.height}</span>{useText}
        </span>
      </span>
      <span className={cn("grid size-5 shrink-0 place-items-center rounded-[5px] border", selected ? "border-ap-blue bg-ap-blue text-ap-card" : "border-ap-switch-off")}>
        {selected && <Check className="size-3" strokeWidth={1.7} />}
      </span>
    </label>
  );
}

function CustomSizes({ on, setOn, rows, setRows }: { on: boolean; setOn: (v: boolean) => void; rows: CustomRow[]; setRows: (r: CustomRow[]) => void }) {
  const toggle = () => {
    if (!on && !rows.length) setRows([{ id: rid(), w: "", h: "" }]);
    setOn(!on);
  };
  const update = (id: string, k: "w" | "h", v: string) => setRows(rows.map((r) => (r.id === id ? { ...r, [k]: v.replace(/[^0-9]/g, "") } : r)));
  const preset = (w: number, h: number) => {
    if (rows.some((r) => num(r.w) === w && num(r.h) === h)) return;
    const empty = rows.find((r) => !r.w && !r.h);
    setRows(empty ? rows.map((r) => (r === empty ? { ...r, w: String(w), h: String(h) } : r)) : [...rows, { id: rid(), w: String(w), h: String(h) }]);
  };
  return (
    <div className={cn("rounded-lg border", on ? "border-ap-blue bg-ap-soft-blue" : "border-ap-hairline bg-ap-card")}>
      <label className="relative flex cursor-pointer h-auto min-h-16 w-full items-center justify-start gap-3 whitespace-normal p-2.5 text-left">
        <input type="checkbox" checked={on} onChange={toggle} aria-label="Custom size" className="ap-export-card-input" />
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-ap-panel text-ap-muted"><Plus className="size-5" strokeWidth={1.7} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold">Custom size</span>
          <span className="mt-0.5 block text-[12px] font-normal text-ap-muted">Any width × height, for ad networks and banners</span>
        </span>
        <span className={cn("grid size-5 shrink-0 place-items-center rounded-[5px]", on ? "bg-ap-blue text-ap-card" : "border-[1.5px] border-ap-hairline")}>
          {on && <Check className="size-3" strokeWidth={2.5} />}
        </span>
      </label>
      <Reveal show={on}>
        <div className="space-y-3 px-3 pb-3.5 sm:px-3.5">
          {rows.map((r, i) => {
            const w = num(r.w), h = num(r.h);
            const err = r.w || r.h ? customError(w, h) : null;
            const eid = `cs-err-${r.id}`;
            return (
              <div key={r.id}>
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <label className="sr-only" htmlFor={`cw-${r.id}`}>Width in pixels, size {i + 1}</label>
                  <input id={`cw-${r.id}`} inputMode="numeric" placeholder="Width" value={r.w} onChange={(e) => update(r.id, "w", e.target.value)} aria-invalid={!!err} aria-describedby={err ? eid : undefined}
                    className="h-9 w-[84px] rounded-lg border border-ap-hairline bg-ap-card px-2 text-center nums" />
                  <span className="text-ap-muted">×</span>
                  <label className="sr-only" htmlFor={`ch-${r.id}`}>Height in pixels, size {i + 1}</label>
                  <input id={`ch-${r.id}`} inputMode="numeric" placeholder="Height" value={r.h} onChange={(e) => update(r.id, "h", e.target.value)} aria-invalid={!!err} aria-describedby={err ? eid : undefined}
                    className="h-9 w-[84px] rounded-lg border border-ap-hairline bg-ap-card px-2 text-center nums" />
                  <span className="text-ap-muted">px</span>
                  {!err && w && h && <span className="text-ap-muted nums">{ratioLabel(w, h)}</span>}
                  {rows.length > 1 && (
                    <button type="button" aria-label={`Remove size ${i + 1}`} onClick={() => setRows(rows.filter((x) => x.id !== r.id))} className="ml-auto grid size-8 min-h-0 min-w-0 place-items-center rounded-lg text-ap-muted hover:bg-ap-panel">
                      <X className="size-4" strokeWidth={1.7} />
                    </button>
                  )}
                </div>
                {err && <p id={eid} className="mt-1 text-[12px] text-destructive">{err}</p>}
              </div>
            );
          })}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[12px] text-ap-muted">Quick add</span>
            {CUSTOM_PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => preset(p.w, p.h)} className="min-h-0 rounded-full bg-ap-panel px-2.5 py-1 text-[12px] hover:bg-ap-inner">
                <span className="nums">{p.w}×{p.h}</span> <span className="text-ap-muted">{p.label}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setRows([...rows, { id: rid(), w: "", h: "" }])} className="min-h-0 text-[13px] font-medium text-ap-blue hover:underline">+ Add another size</button>
          <p className="sr-only">Sizes from {CUSTOM_MIN} to {CUSTOM_MAX} px.</p>
        </div>
      </Reveal>
    </div>
  );
}

/** Smooth collapse; hidden content is inert so keyboard and screen readers skip it. Values are kept. */
function Reveal({ show, children }: { show: boolean; children: React.ReactNode }) {
  return (
    <div className="ap-reveal grid" style={{ gridTemplateRows: show ? "1fr" : "0fr" }} inert={!show} aria-hidden={!show}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function IssueThumb({ project, frames, index, images, brand }: { project: Project; frames: Frame[]; index: number; images: Map<string, HTMLImageElement> | null; brand: BrandStyle }) {
  return <MiniRender project={project} frames={frames} brand={brand} images={images} format="1:1" width={36} index={index} />;
}

function Sub({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-[13px] font-semibold">{label}</div>
      {children}
    </div>
  );
}

function Seg<T extends string | number>({ value, onChange, options, label }: { value: T | null; onChange: (v: T) => void; options: { v: T; l: string; s?: string }[]; label: string }) {
  return (
    <RadioGroup aria-label={label} orientation="horizontal" value={value == null ? "" : String(value)} onKeyDown={(event) => {
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      const radios = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
      const index = radios.indexOf(event.target as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : (index + (event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
      const option = options[next];
      if (!option) return;
      onChange(option.v);
      radios[next]?.focus();
    }} onValueChange={(v) => {
      const option = options.find((o) => String(o.v) === v);
      if (option) onChange(option.v);
    }} className="flex gap-[3px] rounded-lg bg-ap-panel p-[3px]">
      {options.map((o) => (
        <RadioGroupPrimitive.Item key={String(o.v)} value={String(o.v)} asChild>
          <Button variant="ghost" className={cn("flex h-auto min-h-10 min-w-0 flex-1 flex-col items-center justify-center gap-0 whitespace-normal rounded-lg px-1.5 py-1 text-[13px] leading-tight", value === o.v && "bg-ap-card font-semibold shadow-ap-soft")}>
            {o.l}{o.s && <span className="text-[11px] font-normal text-ap-muted nums">{o.s}</span>}
          </Button>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroup>
  );
}

function FormatCard({ on, onClick, icon, title, sub }: { on: boolean; onClick: () => void; icon: React.ReactNode; title: string; sub: string }) {
  return (
    <label className={cn("relative flex cursor-pointer h-auto min-h-16 min-w-0 flex-col items-start gap-0 whitespace-normal rounded-lg border p-3.5 text-left", on ? "border-ap-blue bg-ap-soft-blue" : "border-ap-hairline bg-ap-card")}>
      <input type="checkbox" checked={on} onChange={onClick} aria-label={title} className="ap-export-card-input" />
      <span aria-hidden="true" className={cn("absolute top-3 right-3 grid size-5 place-items-center rounded-[5px] border", on ? "border-ap-blue bg-ap-blue text-ap-card" : "border-ap-switch-off")}>
        {on && <Check className="size-3" strokeWidth={1.7} />}
      </span>
      {icon}<span className="mt-2 text-[14px] font-semibold">{title}</span><span className="text-[12px] text-ap-muted">{sub}</span>
    </label>
  );
}

function PreviewPanel(props: ComponentProps<typeof ReelCard>) {
  return <ReelCard {...props} />;
}

function PlatformPills({ selected, onChange }: { selected: Set<SizeId>; onChange: (sizes: Set<SizeId>) => void }) {
  return (
          <div className="-mt-2 mb-4 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-[12px] font-semibold text-ap-muted">Posting to</span>
            {PLATFORMS.map((p) => {
              const st = platformState(p.id, selected);
              return (
                <Button
                  variant="ghost"
                  key={p.id}
                  type="button"
                  aria-pressed={st === "on"}
                  onClick={() => onChange(togglePlatform(p.id, selected))}
                  className={cn(
                    "h-8 min-h-0 rounded-full border px-3 text-[13px] font-normal transition-colors",
                    st === "on" ? "border-ap-blue bg-ap-soft-blue text-ap-blue" : "border-transparent bg-ap-panel text-ap-ink hover:bg-ap-inner",
                  )}
                >
                  {p.name}
                </Button>
              );
            })}
          </div>
  );
}

type QualityProps = {
  mp4: boolean; gif: boolean; fps: number; setFps: (v: number) => void;
  gSize: GifSize; setGSize: (v: GifSize) => void; gColors: GifColors; setGColors: (v: GifColors) => void;
  gFps: number; setGFps: (v: number) => void; gLoop: "forever" | "once"; setGLoop: (v: "forever" | "once") => void;
  qualityOpen: boolean; setQualityOpen: (v: boolean) => void; advancedOpen: boolean; setAdvancedOpen: (v: boolean) => void;
  gifPreset: GifPresetId | null; applyGifPreset: (v: GifPresetId) => void; qualitySummary: string;
};
function QualitySettings({ mp4, gif, fps, setFps, gSize, setGSize, gColors, setGColors, gFps, setGFps, gLoop, setGLoop, qualityOpen, setQualityOpen, advancedOpen, setAdvancedOpen, gifPreset, applyGifPreset, qualitySummary }: QualityProps) {
  return (
          <Collapsible open={qualityOpen} onOpenChange={setQualityOpen} className="mt-3">
            <CollapsibleTrigger asChild><Button variant="ghost" className="grid h-auto min-h-10 w-full grid-cols-[minmax(0,1fr)_auto] gap-2 bg-ap-panel px-3 py-2 text-left text-[14px]">
              <span className="min-w-0 whitespace-normal">Fine-tune quality</span>
              <span className="flex max-w-[150px] items-center gap-1 text-right text-[12px] font-normal text-ap-muted sm:max-w-none"><span className="min-w-0 whitespace-normal nums">{qualitySummary}</span><ChevronDown className={cn("size-3 shrink-0", qualityOpen && "rotate-180")} strokeWidth={1.7} /></span>
            </Button></CollapsibleTrigger>
            <CollapsibleContent>
              {!mp4 && !gif && <p className="mt-4 text-[13px] text-ap-muted">Pick a format to see its options.</p>}
              <Reveal show={mp4}>
                <div className="mt-5 mb-2 text-[13px] font-semibold">Video motion</div>
                <Seg label="Video motion" value={fps} onChange={setFps} options={VIDEO_FPS_OPTIONS} />
              </Reveal>
              <Reveal show={gif}>
                <div className="mt-6 border-t border-ap-hairline pt-5">
                  <AppSectionLabel className="mb-3">GIF quality</AppSectionLabel>
                  <Seg<GifPresetId> label="GIF quality presets" value={gifPreset} onChange={applyGifPreset} options={GIF_PRESETS.map((p) => ({ v: p.id, l: p.label, s: p.subtitle }))} />
                  {!gifPreset && <p className="mt-2 text-[12px] text-ap-muted" role="status">Custom settings in use</p>}
                  <div className="mt-4 flex items-center justify-between gap-3"><label htmlFor="gif-loop" className="text-[13px] font-medium">Loop forever</label><Switch id="gif-loop" aria-label="Loop forever" checked={gLoop === "forever"} onCheckedChange={(v) => setGLoop(v ? "forever" : "once")} /></div>
                  <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen} className="mt-3">
                    <CollapsibleTrigger asChild><Button variant="ghost" className="h-7 px-0 text-[13px] font-normal text-ap-blue">Advanced <ChevronDown className={cn("size-3", advancedOpen && "rotate-180")} strokeWidth={1.7} /></Button></CollapsibleTrigger>
                    <CollapsibleContent className="mt-3 space-y-3">
                      <Sub label="Size"><Seg label="GIF size" value={gSize} onChange={setGSize} options={GIF_SIZE_OPTIONS} /></Sub>
                      <Sub label="Colors"><Seg label="GIF colors" value={gColors} onChange={setGColors} options={GIF_COLOR_OPTIONS} /></Sub>
                      <Sub label="Frame rate"><Seg label="GIF frame rate" value={gFps} onChange={setGFps} options={GIF_FPS_OPTIONS} /></Sub>
                    </CollapsibleContent>
                  </Collapsible>
                  {gSize === "full" && <p className="mt-3 text-[12px] text-ap-amber">Full-size GIFs are large files. Pick Balanced or Small for email.</p>}
                </div>
              </Reveal>
            </CollapsibleContent>
          </Collapsible>

  );
}

/* ================================================================== progress */

async function zipAll(files: FileRow[], state: Record<string, JobState>, zipName: string) {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) { const b = state[f.job]?.blob; if (b) entries[f.name] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }]; }
  saveBlob(new Blob([zipSync(entries) as Uint8Array<ArrayBuffer>], { type: "application/zip" }), zipName);
}

function FileList({ files, state }: { files: FileRow[]; state: Record<string, JobState> }) {
  return (
    <div className="space-y-2">
      {files.map((f) => {
        const s = state[f.job];
        return (
          <div key={f.name} className="rounded-[14px] bg-ap-panel px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="rounded-md bg-ap-card px-1.5 py-0.5 text-[10px] font-semibold uppercase">{f.kind}</span>
              <span className="min-w-0 flex-1 truncate text-[14px]">{f.name}</span>
              {s?.blob ? (
                <button type="button" className="flex items-center gap-1 text-[14px] font-medium text-ap-blue" onClick={() => { if (downloadsBlockedHere()) { toast.error(SAFARI_PREVIEW); return; } void deliverFile(s.blob!, f.name); }}>
                  <Download className="size-4" strokeWidth={1.7} /> Download
                </button>
              ) : (
                <span className="text-[12px] text-ap-muted nums">
                  {s?.status === "cancelled" ? "Cancelled" : s?.status === "error" ? "Failed" : s?.status === "waiting" ? "Waiting" : `${Math.round((s?.progress ?? 0) * 100)}%`}
                </span>
              )}
            </div>
            {!s?.blob && s?.status === "working" && (
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-ap-inner"><div className="h-full bg-ap-blue" style={{ width: `${(s.progress ?? 0) * 100}%` }} /></div>
            )}
            {s?.note && <p className={cn("mt-1.5 text-[12px]", s.status === "error" ? "text-destructive" : "text-ap-muted")}>{s.note}</p>}
          </div>
        );
      })}
    </div>
  );
}

/* ================================================================== history */

type PastExport = { stamp: string; files: string[] };

function PreviousExports({ projectId, workspaceId, version }: { projectId: string; workspaceId: string; version: number }) {
  // The reel's own workspace, where exports are saved, not whichever workspace is selected.
  const [items, setItems] = useState<PastExport[]>([]);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const root = `${workspaceId}/exports/${projectId}`;
      const { data: folders } = await supabase.storage.from(MEDIA_BUCKET).list(root, { limit: 50, sortBy: { column: "name", order: "desc" } });
      const out: PastExport[] = [];
      for (const f of folders ?? []) {
        if (f.id) continue; // files, not folders
        const { data: files } = await supabase.storage.from(MEDIA_BUCKET).list(`${root}/${f.name}`, { limit: 100 });
        const names = (files ?? []).filter((x) => x.id).map((x) => x.name);
        if (names.length) out.push({ stamp: f.name, files: names });
      }
      if (alive) setItems(out);
    })();
    return () => {
      alive = false;
    };
  }, [projectId, workspaceId, version]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const download = async (stamp: string, name: string) => {
    const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(`${workspaceId}/exports/${projectId}/${stamp}/${name}`, 300, { download: name });
    if (error || !data) { toast.error("That file couldn't be downloaded. Try again."); return; }
    if (downloadsBlockedHere()) { toast.error(SAFARI_PREVIEW); return; }
    // Outside the preview, the saved link itself tells the browser to save, so Safari's click rules don't matter.
    if (window.self === window.top) { saveFromUrl(data.signedUrl, name); return; }
    // Inside the preview frame, fetch to a file first: leaving for another site there is blocked.
    try {
      const res = await fetch(data.signedUrl);
      if (!res.ok) throw new Error(String(res.status));
      saveBlob(await res.blob(), name);
    } catch { toast.error("That file couldn't be downloaded. Try again."); }
  };
  const parse = (stamp: string) => new Date(stamp.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, "T$1:$2:$3.$4Z"));
  const when = (stamp: string) => {
    const d = parse(stamp);
    return isNaN(d.getTime()) ? stamp : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  };
  const daysLeft = (stamp: string) => {
    const d = parse(stamp);
    if (isNaN(d.getTime())) return null;
    const left = Math.max(0, Math.ceil(30 - (Date.now() - d.getTime()) / 86_400_000));
    return left <= 1 ? "Deleted within a day" : `${left} days left`;
  };
  return (
    <>
      <Button variant="ghost" data-cta="export-history" onClick={() => setHistoryOpen(true)} className="h-7 px-0 text-[13px] font-normal text-ap-muted">
        Exports ({items.length})
      </Button>
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-[640px]">
          <DialogHeader><DialogTitle>Exports ({items.length})</DialogTitle><DialogDescription>Kept for 30 days</DialogDescription></DialogHeader>
          {!items.length && <p className="text-[14px] text-ap-muted">No previous exports</p>}
          <KlaviyoDisconnect />
          <div className="space-y-3">
        {items.map((it) => (
          <div key={it.stamp} className="rounded-[14px] bg-ap-panel p-3">
            <div className="mb-2 flex justify-between gap-2 text-[12px] text-secondary-text nums">
              <span>{when(it.stamp)}</span>
              <span>{daysLeft(it.stamp)}</span>
            </div>
            <ul className="space-y-1">
              {it.files.map((n) => (
                <li key={n} className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="truncate">{n}{sizeLabelForFile(n) && <span className="ml-2 text-secondary-text">{sizeLabelForFile(n)}</span>}</span>
                  <span className="flex shrink-0 items-center gap-1">
                    {/\.gif$/i.test(n) && <KlaviyoSend projectId={projectId} stamp={it.stamp} name={n} />}
                    <Button variant="ghost" size="sm" onClick={() => void download(it.stamp, n)}>
                      <Download strokeWidth={1.7} /> Download
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
