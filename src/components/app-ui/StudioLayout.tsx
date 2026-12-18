import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, ChevronLeft, MoreHorizontal, Pause, Play, Redo2, SkipBack, StepBack, StepForward, Undo2, X } from "lucide-react";
import { MediaImage } from "@/components/stillframe/MediaImage";
import { AdName, STEPS, StepBar, type StepKey, type StepTitleInfo } from "./StepShell";
import { HelpMenu } from "@/components/stillframe/HelpMenu";
import { StudioTips } from "./StudioTips";
import { useTipContext } from "./tips";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { FrameRail } from "@/components/editor/FrameRail";
import { clock } from "@/components/editor/edit-panel";
import { GravityPantsLogo } from "@/components/GravityPantsLogo";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { Format, NamedBrandKit } from "@/lib/stillframe/types";
import { cn } from "@/lib/utils";
import { Chip, DropdownPill, PillSwitch } from "@/components/app-ui/controls";
import { KitAgainButton } from "@/components/templates/KitAgain";
import { useMakeGlobalTemplate } from "@/components/admin/MakeGlobalTemplate";
import { Button } from "@/components/ui/button";

/** True below 1000px wide, where every step stacks (same breakpoint as Edit). */
export function useCompactStudio() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 999px)");
    const on = () => setCompact(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return compact;
}

export type UndoControls = { canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void };

/** 56px top bar: centre steps only when both side groups have room, including Edit's Draft button. */
export function StudioTopBar({ adId, step, title, undo, draft, menu, next }: { adId: string; step: StepKey; title: StepTitleInfo; undo?: UndoControls | undefined; draft?: ReactNode; menu?: ReactNode; next: ReactNode }) {
  const current = STEPS.findIndex((s) => s.key === step);
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const mod = isMac ? "⌘" : "Ctrl+";
  return (
    <header className="relative z-40 grid h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-ap-hairline bg-ap-card px-3 safe-top min-[1536px]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <Link to="/" aria-label="Gravity Pants home" className="hidden shrink-0 sm:flex"><GravityPantsLogo size={26} /></Link>
        <Link to="/app/reels" className="flex min-h-0 shrink-0 items-center text-[14px] text-ap-blue hover:text-ap-blue-hover">
          <ChevronLeft className="size-4" strokeWidth={1.7} /> <span className="hidden sm:inline">Reels</span>
        </Link>
        <span className="hidden text-ap-faint sm:inline" aria-hidden>·</span>
        <AdName title={title} />
      </div>
      <StepBar adId={adId} current={current} className="hidden min-[1536px]:inline-flex" />
      <div className="flex min-w-0 items-center justify-end gap-1">
        {undo && (
          <>
            <button type="button" onClick={undo.onUndo} disabled={!undo.canUndo} aria-label="Undo" title={`Undo (${mod}Z)`} className="grid size-9 min-h-0 min-w-0 shrink-0 place-items-center rounded-lg text-ap-ink hover:bg-ap-panel disabled:opacity-35 disabled:hover:bg-transparent"><Undo2 className="size-[18px]" strokeWidth={1.7} /></button>
            <button type="button" onClick={undo.onRedo} disabled={!undo.canRedo} aria-label="Redo" title={`Redo (${isMac ? "⇧⌘Z" : "Ctrl+Shift+Z"})`} className="grid size-9 min-h-0 min-w-0 shrink-0 place-items-center rounded-lg text-ap-ink hover:bg-ap-panel disabled:opacity-35 disabled:hover:bg-transparent"><Redo2 className="size-[18px]" strokeWidth={1.7} /></button>
          </>
        )}
        {draft}
        <HelpMenu studio />
        {menu && <Popover>
          <PopoverTrigger asChild>
            <button type="button" aria-label="More" className="grid size-9 min-h-0 min-w-0 shrink-0 place-items-center rounded-lg text-ap-ink hover:bg-ap-panel"><MoreHorizontal className="size-[18px]" strokeWidth={1.7} /></button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[300px] space-y-3 p-3">
            {menu}
          </PopoverContent>
        </Popover>}
        <span className="ml-1 shrink-0">{next}</span>
      </div>
    </header>
  );
}

/** Separate steps below 1536px so laptop action buttons never paint over navigation. */
export function StudioStepStrip({ adId, step }: { adId: string; step: StepKey }) {
  return (
    <div className="shrink-0 overflow-x-auto border-b border-ap-hairline bg-ap-card px-3 py-1.5 min-[1536px]:hidden">
      <StepBar adId={adId} current={STEPS.findIndex((s) => s.key === step)} className="flex w-max" />
    </div>
  );
}

/** Fills the screen below anything above it (e.g. a site notice) so the page never scrolls. */
export function useShellHeight() {
  const ref = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setTop(Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);
  return { ref, style: { height: `calc(100dvh - ${top}px)` } };
}

/** Flat canvas: the preview is the largest box of the ratio that fits, minus 40px each side and 56px top and bottom, centred, gliding on resize. */
export function StudioCanvas({ ratio, label, children, notice, foot, overlay, onEmptyClick }: { ratio: number; label?: string | undefined; children: ReactNode; notice?: ReactNode;
  /** Floats at the bottom of the canvas area, in its margin, so an offer never resizes the preview. */
  foot?: ReactNode; overlay?: ReactNode; onEmptyClick?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const aw = Math.max(0, el.clientWidth - 80);
      // Narrow screens keep the smaller margin they had before the laptop layout.
      const ah = Math.max(0, el.clientHeight - (window.matchMedia("(max-width: 999px)").matches ? 56 : 112));
      // Height follows the whole-pixel width, so every step's preview is the same size to the pixel.
      const w = Math.floor(Math.min(aw, ah * ratio));
      setBox({ w, h: Math.floor(w / ratio) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ratio]);
  return (
    <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden rounded-[24px] bg-ap-media">
      {notice && <div className="pointer-events-none absolute inset-x-3 top-2.5 z-10 flex flex-col items-center gap-2 *:pointer-events-auto">{notice}</div>}
      <div className="absolute inset-0 grid place-items-center" onPointerDown={(e) => { if (e.target === e.currentTarget) onEmptyClick?.(); }}>
        <div style={{ width: box.w, height: box.h }} className="relative transition-[width,height] duration-[280ms] ease-(--studio-ease) motion-reduce:transition-none">
          {box.w > 0 && children}
          {overlay}
        </div>
      </div>
      {label && <span className="studio-mono pointer-events-none absolute bottom-3 left-4 text-[11.5px] text-ap-muted">{label}</span>}
      {foot && <div className="pointer-events-none absolute inset-x-3 bottom-2 z-10 flex justify-center *:pointer-events-auto">{foot}</div>}
    </div>
  );
}

/** 56px bar above the canvas: label and segmented control left, chips right. */
export function StageBar({ label, children }: { label?: string; children?: ReactNode }) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-3 overflow-x-auto">
      {label && <span className="shrink-0 text-[12px] font-semibold text-ap-badge">{label}</span>}
      {children}
    </div>
  );
}

export function StageChip({ on, onClick, children }: { on?: boolean; onClick?: () => void; children: ReactNode }) {
  return <Chip selected={on} onClick={onClick} className="studio-mono">{children}</Chip>;
}

/** The five sizes in the order every stage bar shows them. */
export const STUDIO_SHAPES: Format[] = ["9:16", "4:5", "1:1", "5:4", "16:9"];

/** Size switch for a stage bar ("Main size" on Format, "Preview as" on Photos). */
export function StageSizes({ label, value, onChange, disabled, tip = "previewAs" }: { tip?: "previewAs" | "mainSize"; label: string; value: Format; onChange: (f: Format) => void; disabled?: boolean | undefined }) {
  return <PillSwitch tip={tip} label={label} value={value} onChange={onChange} disabled={disabled} options={STUDIO_SHAPES.map((f) => ({ value: f, label: <span className="studio-mono">{f}</span> }))} />;
}

/** Small tool button on the right of the timeline's first row. */
export const TimelineTool = forwardRef<HTMLButtonElement, ComponentPropsWithoutRef<"button">>(function TimelineTool({ className, children, ...props }, ref) {
  return <button ref={ref} type="button" {...props} className={cn("inline-flex h-7 min-h-0 min-w-0 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-medium text-ap-ink shadow-[inset_0_0_0_1px_var(--ap-hairline)] outline-hidden hover:bg-ap-panel focus-visible:shadow-ap-focus disabled:opacity-40", className)}>{children}</button>;
});

function skipsKeys(target: EventTarget | null, space: boolean) {
  const el = target as HTMLElement | null;
  if (!el?.closest) return false;
  if (el.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [role="slider"], [role="radiogroup"], [role="listbox"]')) return true;
  return space && Boolean(el.closest('button, a, [role="button"], [role="switch"], [role="tab"]'));
}

/**
 * The timeline on every step: 156px, white, 20px side padding.
 * Row 1 (48px): legend, transport, tools. Row 2: the track passed as children.
 * `keys` adds Space and the arrow keys; Edit handles its own keys, so it leaves this off.
 */
export function StudioBottom({ playing, onTogglePlay, time, total, disabled, children, frames, legend, tools, onStart, onPrev, onNext, keys }: {
  playing?: boolean; onTogglePlay?: (() => void) | undefined; time?: number; total?: number; disabled?: boolean; children: ReactNode;
  /** Number of frames, for the legend. */
  frames?: number;
  /** Replaces the "5 frames · 12.5 sec" text. */
  legend?: ReactNode;
  tools?: ReactNode;
  onStart?: (() => void) | undefined; onPrev?: (() => void) | undefined; onNext?: (() => void) | undefined; keys?: boolean;
}) {
  useTipContext({ playing: Boolean(playing) });
  const live = useRef({ onTogglePlay, onPrev, onNext });
  live.current = { onTogglePlay, onPrev, onNext };
  useEffect(() => {
    if (!keys || disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === " " && !skipsKeys(e.target, true)) { e.preventDefault(); live.current.onTogglePlay?.(); }
      else if (e.key === "ArrowLeft" && !skipsKeys(e.target, false)) { e.preventDefault(); live.current.onPrev?.(); }
      else if (e.key === "ArrowRight" && !skipsKeys(e.target, false)) { e.preventDefault(); live.current.onNext?.(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys, disabled]);
  const step = "grid size-7 min-h-0 min-w-0 place-items-center rounded-full text-ap-body outline-hidden hover:bg-ap-panel hover:text-ap-ink focus-visible:shadow-ap-focus disabled:opacity-40 disabled:hover:bg-transparent";
  return (
    <footer className="flex h-[116px] shrink-0 flex-col border-t border-ap-hairline bg-ap-card px-3 min-[1000px]:h-[156px] min-[1000px]:px-5">
      <div className="grid h-10 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 min-[1000px]:h-12">
        <div className="flex min-w-0 items-center gap-3 text-[12.5px] text-ap-body">
          <span className="hidden truncate tabular-nums sm:inline">{legend ?? (frames !== undefined && total !== undefined ? `${frames} ${frames === 1 ? "frame" : "frames"} · ${total.toFixed(1)} sec` : null)}</span>
          {!disabled && !legend && (
            <span className="hidden shrink-0 items-center gap-3 text-[11.5px] text-ap-muted min-[1180px]:flex">
              <span data-tip="ownHeadline" className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-ap-dot-text" />Own headline style</span>
              <span data-tip="ownSubline" className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-ap-dot-subline" />Own subline style</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onStart} disabled={disabled || !onStart} aria-label="Go to start" title="Go to start" className={step}><SkipBack className="size-3.5" strokeWidth={1.7} /></button>
          <button type="button" onClick={onPrev} disabled={disabled || !onPrev} aria-label="Previous frame" title="Previous frame (←)" className={step}><StepBack className="size-3.5" strokeWidth={1.7} /></button>
          <button type="button" onClick={onTogglePlay} disabled={disabled} aria-label={playing ? "Pause" : "Play"} title={playing ? "Pause (Space)" : "Play (Space)"} className="mx-1 grid size-9 min-h-0 min-w-0 place-items-center rounded-full bg-ap-ink text-ap-card outline-hidden hover:opacity-85 focus-visible:shadow-ap-focus disabled:opacity-40">
            {playing ? <Pause className="size-3.5" fill="currentColor" /> : <Play className="ml-0.5 size-3.5" fill="currentColor" />}
          </button>
          <button type="button" onClick={onNext} disabled={disabled || !onNext} aria-label="Next frame" title="Next frame (→)" className={step}><StepForward className="size-3.5" strokeWidth={1.7} /></button>
          {!disabled && time !== undefined && total !== undefined && (
            <span className="studio-mono ml-2 whitespace-nowrap text-[12.5px] text-ap-body"><span className="text-ap-ink">{clock(time)}</span> / {clock(total)}</span>
          )}
        </div>
        <div className="flex min-w-0 items-center justify-end gap-1.5 text-[12.5px] text-ap-muted">{tools}</div>
      </div>
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
    </footer>
  );
}

/** Timeline track for steps other than Edit: view-only unless onReorder or onAdd is given. */
export function FrameStrip({ doc, format, images, version, current, time, endSeconds, onSelect, onReorder, onAdd }: {
  doc: EditorDoc; format: Format; images: Map<string, HTMLImageElement>; version: number; current?: number; time?: number; endSeconds?: number;
  onSelect?: (i: number) => void; onReorder?: ((from: number, to: number) => void) | undefined; onAdd?: (() => void) | undefined;
}) {
  return <FrameRail doc={doc} format={format} images={images} version={version} frameIndex={current ?? -1} time={time} endSeconds={endSeconds ?? 0}
    onSelect={(i) => onSelect?.(i)} editable={Boolean(onReorder || onAdd)} onReorder={onReorder} onAdd={onAdd} />;
}

/** Format step strip: no frames yet. */
export function EmptyStrip() {
  return (
    <div className="flex items-center gap-0.5 pt-1 min-[1000px]:pt-5">
      {Array.from({ length: 5 }, (_, i) => <span key={i} aria-hidden className="h-[60px] w-[100px] shrink-0 rounded-[10px] border border-dashed border-placeholder-border min-[1000px]:h-[68px]" />)}
      <span className="ml-2 hidden text-[13px] text-ap-muted lg:inline">Your photos become frames here in the next step.</span>
    </div>
  );
}

/** "Manage": what the kit holds, and the way to the Brand kit page. */
function KitManage({ kit }: { kit: NamedBrandKit | undefined }) {
  const label = "text-[12px] font-semibold text-ap-badge";
  const logo = (path: string | null, dark: boolean, name: string) => (
    <div className="min-w-0 flex-1">
      <div className={cn("grid h-16 place-items-center rounded-[10px]", dark ? "checker-dark" : "checker")}>
        {path ? <MediaImage path={path} alt="" className="max-h-11 max-w-[80%] object-contain" /> : <span className="text-[11px] text-ap-faint">None yet</span>}
      </div>
      <div className="mt-1 text-center text-[11.5px] text-ap-body">{name}</div>
    </div>
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="min-h-0 min-w-0 shrink-0 rounded-full px-1 text-[13px] font-medium text-ap-blue outline-hidden hover:text-ap-blue-hover focus-visible:shadow-ap-focus">Manage</button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={12} className="w-[320px] space-y-4 p-4" aria-label="Brand kit">
        <div className="text-[15px] font-semibold tracking-[-0.01em] text-ap-ink">{kit?.name ?? "No brand kit"}</div>
        {kit ? (
          <>
            <div className="space-y-2">
              <div className={label}>Logos</div>
              <div className="flex gap-2.5">{logo(kit.logo_url, false, "For light photos")}{logo(kit.logo_dark_url, true, "For dark photos")}</div>
            </div>
            <div className="space-y-2">
              <div className={label}>Colours</div>
              {kit.colors.length ? (
                <div className="flex flex-wrap gap-2">{kit.colors.map((c) => <span key={c} title={c.toUpperCase()} aria-label={c.toUpperCase()} className="size-7 rounded-full border border-ap-hairline" style={{ background: c }} />)}</div>
              ) : <p className="text-[12.5px] text-ap-muted">None yet</p>}
            </div>
            <div className="space-y-1.5">
              <div className={label}>Fonts</div>
              {([["Headline", kit.headline_font], ["Subline", kit.subline_font]] as const).map(([name, font]) => (
                <div key={name} className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="text-ap-body">{name}</span>
                  <span className="min-w-0 truncate text-ap-ink" style={font ? { fontFamily: `"${font}"` } : undefined}>{font ?? "Not set"}</span>
                </div>
              ))}
            </div>
            <p className="text-[12.5px] leading-snug text-ap-muted">Changes here apply to every ad that uses this kit.</p>
          </>
        ) : (
          <p className="text-[13px] leading-snug text-ap-muted">This ad isn't using a brand kit. Choose one from the list, or make one on the Brand kit page.</p>
        )}
        <a href="/app/brand" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[13px] font-medium text-ap-blue hover:text-ap-blue-hover">Open Brand kit <ArrowUpRight className="size-3.5" strokeWidth={1.7} /></a>
      </PopoverContent>
    </Popover>
  );
}

/** Brand kit row at the top of the left panel on every step: label, dropdown, Manage. Without onKit it only shows the kit. */
export function StudioKitRow({ kits, kitId, onKit, disabled, after }: { kits: NamedBrandKit[] | undefined; kitId: string | null; onKit?: ((id: string | null) => void) | undefined; disabled?: boolean | undefined; after?: ReactNode }) {
  const current = kits?.find((k) => k.id === kitId);
  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-b border-ap-hairline px-6">
      <span className="shrink-0 text-[13px] text-ap-body">Brand kit</span>
      {onKit ? (
        <DropdownPill fill aria-label="Brand kit" value={current?.id ?? ""} disabled={disabled} onChange={(e) => onKit(e.target.value || null)}>
          <option value="">None</option>
          {(kits ?? []).map((k) => <option key={k.id} value={k.id}>{k.name}{k.is_default ? " (default)" : ""}</option>)}
        </DropdownPill>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ap-ink">{current?.name ?? "None"}</span>
      )}
      <KitManage kit={current} />
      {after}
    </div>
  );
}

/** Left panel: header (step eyebrow, 20px title, one-line description), scrolling body, optional fixed footer. */
export function StudioPanel({ step, title, description, tag, children, footer }: { step: StepKey; title: string; description?: ReactNode; tag?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  const n = STEPS.findIndex((s) => s.key === step) + 1;
  return (
    <>
      <div className="shrink-0 border-b border-ap-hairline px-6 pt-4 pb-3.5">
        <div className="text-[12px] font-semibold text-ap-badge nums">Step {n} of {STEPS.length}</div>
        <h1 className="mt-0.5 flex flex-wrap items-center gap-2 text-[20px] font-semibold tracking-[-0.02em] text-ap-ink">{title}{tag}</h1>
        {description && <p className="mt-1 text-[13px] leading-snug text-ap-muted">{description}</p>}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-5 pb-8">{children}</div>
      {footer && <div className="shrink-0 border-t border-ap-hairline px-6 py-3 text-[12.5px] text-ap-muted">{footer}</div>}
    </>
  );
}

/**
 * One layout for all five steps. Laptop: grid rows 56px top bar / notices / body / 156px timeline, no page scroll.
 * Only the panel, the stage bar and the primary button change between steps.
 * Under 1000px: "stack" scrolls preview, timeline, settings; "fixed" (Edit) keeps one screen and takes `after` below the timeline.
 */
export function StudioShell({ adId, step, title, undo, draft, menu, next, banner, kit, panel, panelFit, stage, bottom, after, narrow = "stack", className }: {
  adId: string; step: StepKey; title: StepTitleInfo; undo?: UndoControls | undefined; draft?: ReactNode; menu?: ReactNode; next: ReactNode; banner?: ReactNode;
  /** Brand kit row above the panel. */
  kit?: ReactNode;
  panel: ReactNode;
  /** Edit: the panel is as wide as its rail + drawer (428px open) instead of a fixed 428px. */
  panelFit?: boolean;
  stage: ReactNode; bottom: ReactNode; after?: ReactNode; narrow?: "stack" | "fixed"; className?: string;
}) {
  const compact = useCompactStudio();
  const shell = useShellHeight();
  const bar = <StudioTopBar adId={adId} step={step} title={title} undo={undo} draft={draft} menu={menu} next={next} />;
  if (compact) {
    const fixed = narrow === "fixed";
    return (
      <div ref={shell.ref} style={fixed ? shell.style : undefined} className={cn("ap-flow flex flex-col bg-ap-card", fixed ? "overflow-hidden" : "min-h-dvh", className)}>
        {bar}
        <StudioStepStrip adId={adId} step={step} />
        {banner}
        {fixed ? (
          <section aria-label="Preview" className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-ap-card px-3 pb-3">{stage}</section>
        ) : (
          <section aria-label="Preview" className="flex h-[52vh] min-h-[320px] shrink-0 flex-col bg-ap-card px-3 pb-3">{stage}</section>
        )}
        {bottom}
        {fixed ? after : <aside aria-label="Settings" className="flex flex-col border-t border-ap-hairline bg-ap-card">{kit}{panel}</aside>}
        <StudioTips />
      </div>
    );
  }
  return (
    <div ref={shell.ref} style={shell.style} className={cn("ap-flow grid grid-rows-[56px_auto_auto_minmax(0,1fr)_156px] overflow-hidden", className)}>
      {bar}
      <StudioStepStrip adId={adId} step={step} />
      <div className="min-w-0">{banner}</div>
      <div className="flex min-h-0 min-w-0">
        <aside aria-label="Settings" className={cn("flex shrink-0 flex-col border-ap-hairline bg-ap-card", !panelFit && "w-[428px] border-r")}>
          {kit && <div className={cn(panelFit && "w-0 min-w-full overflow-hidden border-r border-ap-hairline")}>{kit}</div>}
          {panel}
        </aside>
        <section aria-label="Preview" className="relative flex min-w-0 flex-1 flex-col px-5 pb-5">{stage}</section>
      </div>
      {bottom}
      <StudioTips />
    </div>
  );
}

/** Shared archive, reuse and staff rows; document editing stays in the step panels. */
export function AdMenu({ doc, readOnly }: { doc: EditorDoc; readOnly?: boolean | undefined }) {
  const global = useMakeGlobalTemplate();
  return (
    <>
      <div className="flex items-center justify-between text-[13px] text-ap-muted">
        Exports
        <Link to="/app/reels" search={{ tab: "exports" }} className="text-ap-blue hover:text-ap-blue-hover">See the list</Link>
      </div>
      {!readOnly && <KitAgainButton adId={doc.project.id} templateId={doc.project.template_id} />}
      {global.isAdmin && <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => void global.run(doc.project.id)}>Make global template</Button>}
    </>
  );
}

export { X };
