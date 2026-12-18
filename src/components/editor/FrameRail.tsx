import { forwardRef, useEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { ArrowDown, ChevronDown, MoreHorizontal, Plus } from "lucide-react";
import type { EditorDoc } from "@/lib/stillframe/data";
import { ACCEPTED_IMAGE_TYPES } from "@/lib/stillframe/media";
import type { Format, Frame } from "@/lib/stillframe/types";
import { FrameFilm } from "./FrameThumb";
import { TimingPanel, TransitionPanel, type InspectorActions } from "./Inspector";
import { BLOCK_GAP, fitScale, rulerTicks, timelineLayout, xAt } from "./timeline";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";

const LABEL: Record<string, string> = { cut: "Cut", fade: "Fade", slide: "Slide", zoom: "Zoom", wipe: "Wipe", dip_black: "Dip" };
const CHIP = "h-[18px] min-h-0 min-w-0 gap-0.5 rounded-full bg-ap-card px-1.5 text-[10px] font-medium leading-none shadow-segment outline-hidden focus-visible:shadow-ap-focus";

export const TransitionChip = forwardRef<HTMLButtonElement, Omit<ComponentPropsWithoutRef<typeof Button>, "onClick"> & { frame: Frame; compact?: boolean; onClick?: () => void }>(function TransitionChip({ frame, compact, onClick, className, ...props }, ref) {
  const label = LABEL[frame.transition_in?.type ?? "cut"] ?? "Cut";
  return <Button ref={ref} type="button" variant="plain" size="sm" {...props} onClick={(e) => { e.stopPropagation(); onClick?.(); }} onPointerDown={(e) => e.stopPropagation()} className={cn(CHIP, "text-el-timing", compact && "h-4 px-1 text-[9px]", className)} aria-label={props["aria-label"] ?? `Transition: ${label}`}>
    {!compact && <ArrowDown className="size-2.5" strokeWidth={1.7} />}{label}
  </Button>;
});


/** "Photo… / Colour only" menu shared by the + tile and the "+ Frame" tool. */
export function AddFrameMenu({ onAddFiles, onAddColorFrame, align = "end", children }: { onAddFiles: (files: File[]) => void; onAddColorFrame: () => void; align?: "start" | "end"; children: ReactNode }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return <>
    <DropdownMenu><DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align={align}><DropdownMenuItem onSelect={() => inputRef.current?.click()}>Photo…</DropdownMenuItem><DropdownMenuItem onSelect={onAddColorFrame}>Colour only</DropdownMenuItem></DropdownMenuContent>
    </DropdownMenu>
    <input ref={inputRef} type="file" accept={ACCEPTED_IMAGE_TYPES.join(",")} multiple className="hidden" onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) onAddFiles(files); }} />
  </>;
}

type Props = {
  doc: EditorDoc; format: Format; frameIndex: number; images: Map<string, HTMLImageElement>; version: number;
  onSelect: (i: number) => void;
  /** Seconds into the video; places the playhead. */
  time?: number | undefined;
  endSeconds?: number;
  /** False hides the ⋯ menu, the + tile and drag-and-drop. Blocks stay clickable. */
  editable?: boolean;
  uploading?: boolean;
  onReorder?: ((from: number, to: number) => void) | undefined;
  onAddFiles?: ((files: File[]) => void) | undefined; onAddColorFrame?: (() => void) | undefined;
  /** + tile without a menu (Photos step). */
  onAdd?: (() => void) | undefined;
  canPaste?: boolean; onDuplicate?: (i: number) => void; onReplacePhoto?: (i: number) => void; onRemovePhoto?: (i: number) => void; onCopyStyle?: (i: number) => void; onPasteStyle?: (i: number) => void; onDelete?: (i: number) => void;
  /** Phones: duration and transition chips open popovers built from these. */
  actionsForFrame?: ((i: number) => InspectorActions) | undefined;
  warningFrames?: number[];
  offBrandFrames?: number[];
  /** A photo file dropped on a frame replaces that frame's photo. */
  onDropPhoto?: (i: number, file: File) => void;
  /** Laptop: duration and transition chips open the panel's Timing & transition section. */
  onOpenTiming?: ((i: number) => void) | undefined;
};

export function FrameRail({ doc, format, frameIndex, images, version, uploading = false, onSelect, time, endSeconds = 0, editable = true, onReorder, onAddFiles, onAddColorFrame, onAdd, canPaste = false, onDuplicate, onReplacePhoto, onRemovePhoto, onCopyStyle, onPasteStyle, onDelete, actionsForFrame, warningFrames = [], offBrandFrames = [], onDropPhoto, onOpenTiming }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [popup, setPopup] = useState<string | null>(null);
  const frames = doc.frames;
  const addTile = editable && Boolean(onAdd || (onAddFiles && onAddColorFrame));
  const [avail, setAvail] = useState(0);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setAvail(nav.clientWidth));
    ro.observe(nav);
    return () => ro.disconnect();
  }, []);
  const layout = useMemo(() => {
    const durations = frames.map((f) => f.duration_sec);
    return timelineLayout(durations, endSeconds, fitScale(durations, endSeconds, avail - (addTile ? 90 : 14)));
  }, [frames, endSeconds, avail, addTile]);
  const ticks = useMemo(() => rulerTicks(layout), [layout]);
  const menu = editable && Boolean(onDuplicate && onDelete && onReplacePhoto && onRemovePhoto);
  const canDrag = editable && Boolean(onReorder);
  const popovers = editable && !onOpenTiming && Boolean(actionsForFrame);
  const current = layout.blocks[frameIndex];

  // Keep the current frame in view while playing or stepping, without scrolling the page.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || !current) return;
    const left = current.x;
    const right = current.x + current.w + 40;
    if (left < nav.scrollLeft) nav.scrollLeft = Math.max(0, left - 24);
    else if (right > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = right - nav.clientWidth;
  }, [current?.x, current?.w, frameIndex]);

  const move = (from: number, to: number) => onReorder?.(from, to);
  const durationLabel = (f: Frame) => <>{f.duration_sec.toFixed(1)}s</>;

  return <nav ref={navRef} aria-label="Frames" tabIndex={0} className="overflow-x-auto overflow-y-hidden rounded-[10px] outline-hidden focus-visible:shadow-ap-focus" onKeyDown={(e) => {
    if (!e.currentTarget.contains(e.target as Node)) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault(); e.stopPropagation();
    const focused = (e.target as HTMLElement).closest<HTMLElement>("[data-select-frame]")?.dataset["selectFrame"];
    const from = focused === undefined ? frameIndex : Number(focused);
    const next = Math.max(0, Math.min(frames.length - 1, from + (e.key === "ArrowLeft" ? -1 : 1)));
    onSelect(next); navRef.current?.querySelector<HTMLButtonElement>(`[data-select-frame="${next}"]`)?.focus();
  }}>
    <div className="relative m-[3px]" style={{ width: layout.width + (addTile ? 84 : 8) }}>
      <div aria-hidden className="relative hidden h-4 min-[1000px]:block">
        {ticks.map((t) => <span key={t.label} className="studio-mono absolute top-0 h-4 border-l border-ap-hairline pl-1 text-[9.5px] leading-[14px] text-ap-faint" style={{ left: t.x }}>{t.label}</span>)}
      </div>
      <div className="relative h-[60px] min-[1000px]:h-[68px]">
        {frames.map((frame, i) => {
          const b = layout.blocks[i]!;
          const selected = i === frameIndex;
          const ownHeadline = frame.headline?.same_on_all === false;
          const ownSubline = frame.subline?.same_on_all === false;
          const block = (
            <Button type="button" variant="ghost" data-select-frame={i} data-tip={editable ? "frameBlock" : "frameView"} data-tip-arg={i + 1} draggable={canDrag} aria-label={`Frame ${i + 1}`} aria-pressed={selected}
              onDragStart={() => { if (canDrag) setDragFrom(i); }} onDragOver={(e) => { if (!editable) return; e.preventDefault(); setOver(i); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { if (!editable) return; e.preventDefault(); const file = dragFrom === null ? e.dataTransfer.files[0] : undefined; if (file) onDropPhoto?.(i, file); else if (dragFrom !== null && dragFrom !== i) move(dragFrom, i); setDragFrom(null); setOver(null); }} onDragEnd={() => { setDragFrom(null); setOver(null); }}
              onClick={() => onSelect(i)} className={cn("relative h-full w-full min-h-0 min-w-0 overflow-hidden rounded-[10px] bg-control-fill p-0 outline-hidden focus-visible:shadow-ap-focus", selected && "ring-2 ring-ap-blue", over === i && dragFrom !== i && "ring-2 ring-ap-blue/40", dragFrom === i && "opacity-50")}>
              <FrameFilm doc={doc} index={i} format={format} images={images} version={version} width={b.w} height={68} className="pointer-events-none h-full w-full" />
              <span className="absolute left-1 top-1 flex items-center gap-1">
                <span className="flex size-4 items-center justify-center rounded-full bg-foreground/70 text-[10px] font-semibold text-background tabular-nums">{i + 1}</span>
                {offBrandFrames.includes(i) && <span aria-label="Off brand" data-tip="offBrand" className="size-2 rounded-full bg-ap-amber ring-1 ring-background" />}
                {warningFrames.includes(i) && <span aria-label="Photo needs attention" data-tip="photoWarning" className="size-2 rounded-full bg-ap-amber ring-1 ring-background" />}
              </span>
              {(ownHeadline || ownSubline) && (
                <span className="absolute bottom-1.5 left-1.5 flex gap-0.5">
                  <span className="sr-only">{[ownHeadline && "own headline style", ownSubline && "own subline style"].filter(Boolean).join(", ")}</span>
                  {ownHeadline && <span className="size-2 rounded-full bg-ap-dot-text ring-1 ring-background" />}
                  {ownSubline && <span className="size-2 rounded-full bg-ap-dot-subline ring-1 ring-background" />}
                </span>
              )}
            </Button>
          );
          const chipClass = cn(CHIP, "absolute bottom-1 right-1 text-ap-ink tabular-nums");
          const chipAria = `Frame ${i + 1} duration: ${frame.duration_sec.toFixed(1)} seconds`;
          return (
            <div key={frame.id} className={cn("group absolute inset-y-0", selected && "z-[1]")} style={{ left: b.x, width: b.w }}>
              {menu ? (
                <ContextMenu><ContextMenuTrigger asChild>{block}</ContextMenuTrigger><ContextMenuContent className="w-44">
                  <ContextMenuItem onSelect={() => onDuplicate?.(i)}>Duplicate</ContextMenuItem>
                  <ContextMenuItem disabled={i === 0} onSelect={() => move(i, i - 1)}>Move left</ContextMenuItem>
                  <ContextMenuItem disabled={i === frames.length - 1} onSelect={() => move(i, i + 1)}>Move right</ContextMenuItem>
                  <ContextMenuSeparator /><ContextMenuItem onSelect={() => onReplacePhoto?.(i)}>Replace photo…</ContextMenuItem>
                  <ContextMenuItem disabled={!frame.photo?.path} onSelect={() => onRemovePhoto?.(i)}>Remove photo</ContextMenuItem>
                  {onCopyStyle && <ContextMenuItem onSelect={() => onCopyStyle(i)}>Copy style</ContextMenuItem>}{onPasteStyle && <ContextMenuItem disabled={!canPaste} onSelect={() => onPasteStyle(i)}>Paste style</ContextMenuItem>}
                  <ContextMenuSeparator /><ContextMenuItem className="text-destructive focus:text-destructive" disabled={frames.length <= 1} onSelect={() => onDelete?.(i)}>Delete frame</ContextMenuItem>
                </ContextMenuContent></ContextMenu>
              ) : block}
              {menu && (
                <DropdownMenu><DropdownMenuTrigger asChild><Button type="button" variant="plain" size="icon" aria-label={`Frame ${i + 1} actions`} className={cn("absolute right-1 top-1 size-5 min-h-0 min-w-0 gap-0 rounded-full bg-ap-card p-0 shadow-segment outline-hidden group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 focus-visible:shadow-ap-focus data-[state=open]:opacity-100", selected ? "opacity-100" : "opacity-0")}><MoreHorizontal className="size-3.5" strokeWidth={1.7} /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => onDuplicate?.(i)}>Duplicate</DropdownMenuItem>
                    <DropdownMenuItem disabled={i === 0} onSelect={() => move(i, i - 1)}>Move left</DropdownMenuItem>
                    <DropdownMenuItem disabled={i === frames.length - 1} onSelect={() => move(i, i + 1)}>Move right</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onReplacePhoto?.(i)}>{frame.photo?.path ? "Replace photo…" : "Add photo…"}</DropdownMenuItem>
                    <DropdownMenuItem disabled={!frame.photo?.path} onSelect={() => onRemovePhoto?.(i)}>Remove photo</DropdownMenuItem>
                    <DropdownMenuSeparator /><DropdownMenuItem disabled={frames.length <= 1} className="text-destructive focus:text-destructive" onSelect={() => onDelete?.(i)}>Delete frame</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              {onOpenTiming ? (
                <Button type="button" variant="plain" size="sm" onClick={() => onOpenTiming(i)} aria-label={chipAria} className={chipClass}>{durationLabel(frame)}<ChevronDown className="size-2.5" strokeWidth={1.7} /></Button>
              ) : popovers ? (
                <Popover open={popup === `timing:${frame.id}`} onOpenChange={(open) => { setPopup(open ? `timing:${frame.id}` : null); if (open) onSelect(i); }}>
                  <PopoverTrigger asChild><Button type="button" variant="plain" size="sm" aria-label={chipAria} className={chipClass}>{durationLabel(frame)}<ChevronDown className="size-2.5" strokeWidth={1.7} /></Button></PopoverTrigger>
                  <PopoverContent side="top" align="start" collisionPadding={12} className="w-[320px] max-w-[calc(100vw-24px)] space-y-4" aria-label={`Timing for frame ${i + 1}`}>
                    <h2 className="text-[12px] font-semibold text-ap-muted">SHOW FRAME {i + 1} FOR</h2>
                    <div className="space-y-4"><TimingPanel frames={frames} frame={frame} actions={actionsForFrame!(i)} endSeconds={endSeconds} /></div>
                  </PopoverContent>
                </Popover>
              ) : (
                <span className={cn(chipClass, "pointer-events-none inline-flex items-center")}>{durationLabel(frame)}</span>
              )}
            </div>
          );
        })}
        {frames.map((frame, i) => {
          if (i === 0) return null;
          const b = layout.blocks[i]!;
          const name = LABEL[frame.transition_in?.type ?? "cut"] ?? "Cut";
          const aria = `Transition into frame ${i + 1}: ${name}`;
          return (
            <div key={`t:${frame.id}`} className="absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: b.x - BLOCK_GAP / 2 }}>
              {onOpenTiming ? <TransitionChip frame={frame} onClick={() => onOpenTiming(i)} aria-label={aria} /> : popovers ? (
                <Popover open={popup === `transition:${frame.id}`} onOpenChange={(open) => { setPopup(open ? `transition:${frame.id}` : null); if (open) onSelect(i); }}>
                  <PopoverTrigger asChild><TransitionChip frame={frame} aria-label={aria} /></PopoverTrigger>
                  <PopoverContent side="top" align="center" collisionPadding={12} className="w-[320px] max-w-[calc(100vw-24px)] space-y-4" aria-label={`Transition into frame ${i + 1}`}>
                    <h2 className="text-[12px] font-semibold text-ap-muted">TRANSITION INTO FRAME {i + 1}</h2>
                    <TransitionPanel frames={frames} frame={frame} first={false} actions={actionsForFrame!(i)} />
                  </PopoverContent>
                </Popover>
              ) : (
                <span className={cn(CHIP, "pointer-events-none inline-flex items-center text-el-timing")}><ArrowDown className="size-2.5" strokeWidth={1.7} />{name}<span className="sr-only"> into frame {i + 1}</span></span>
              )}
            </div>
          );
        })}
        {layout.end && (
          <div className="absolute inset-y-0 grid place-items-center rounded-[10px] bg-ap-panel text-[10px] font-medium text-ap-muted" style={{ left: layout.end.x, width: layout.end.w }}>End card</div>
        )}
        {addTile && (
          <div className="absolute inset-y-0 w-[68px]" style={{ left: layout.width + 8 }}>
            {onAdd ? (
              <Button type="button" variant="ghost" disabled={uploading} onClick={onAdd} aria-label="Add photos" className="h-full w-full min-h-0 min-w-0 rounded-[10px] border border-dashed border-placeholder-border p-0 text-icon outline-hidden focus-visible:shadow-ap-focus"><Plus className={cn("size-5", uploading && "animate-pulse")} strokeWidth={1.7} /></Button>
            ) : (
              <AddFrameMenu onAddFiles={onAddFiles!} onAddColorFrame={onAddColorFrame!}>
                <Button type="button" variant="ghost" disabled={uploading} aria-label="Add frame" className="h-full w-full min-h-0 min-w-0 rounded-[10px] border border-dashed border-placeholder-border p-0 text-icon outline-hidden focus-visible:shadow-ap-focus"><Plus className={cn("size-5", uploading && "animate-pulse")} strokeWidth={1.7} /></Button>
              </AddFrameMenu>
            )}
          </div>
        )}
      </div>
      {time !== undefined && frames.length > 0 && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 z-20 w-0" style={{ left: xAt(layout, time) }}>
          <span className="absolute left-[-5px] top-0 h-0 w-0 border-x-[5px] border-t-[7px] border-x-transparent border-t-ap-ink" />
          <span className="absolute inset-y-0 left-[-1px] w-[2px] rounded-full bg-ap-ink" />
        </div>
      )}
    </div>
  </nav>;
}
