import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { BookmarkPlus, ChevronDown, ChevronRight, Clock, Image as ImageIcon, Images, PaintBucket, Plus, RotateCcw, Shapes, TextQuote, Type } from "lucide-react";
import { PictureTile, PictureTiles, PillSwitch } from "@/components/app-ui/controls";
import { MediaImage } from "@/components/stillframe/MediaImage";
import { Reveal } from "./Inspector";
import { PANEL_LABEL, PANEL_SECTIONS, type PanelSection, type PanelTarget } from "./edit-panel";
import { cn } from "@/lib/utils";

const FOCUS = "outline-hidden focus-visible:shadow-ap-focus";
const DOT: Record<PanelSection, string> = { photo: "bg-ap-dot-photo", background: "bg-ap-muted", headline: "bg-ap-dot-text", subline: "bg-ap-dot-subline", logo: "bg-ap-dot-logo", timing: "bg-el-timing" };
const RAIL: { key: PanelTarget; label: string; full: string; icon: typeof Type }[] = [
  { key: "photo", label: "Photo", full: "Photo", icon: ImageIcon },
  { key: "background", label: "Backgr.", full: "Background", icon: PaintBucket },
  { key: "headline", label: "Headline", full: "Headline", icon: Type },
  { key: "subline", label: "Subline", full: "Subline", icon: TextQuote },
  { key: "logo", label: "Logo", full: "Logo", icon: Shapes },
  { key: "timing", label: "Timing", full: "Timing & transition", icon: Clock },
  { key: "photos", label: "Photos", full: "Photos", icon: Images },
];

export type PanelPhoto = { path: string; asset_id: string | null; url: string | null; name: string | null; frames: number[] };

/** A pill inside a section header. The header is itself a button, so this is a span with the button role. */
function HeaderPill({ on, tone = "blue", label, tip, disabled, onClick, children }: { tip: string; on: boolean; tone?: "blue" | "purple"; label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  const act = (e: MouseEvent | KeyboardEvent) => { e.stopPropagation(); e.preventDefault(); if (!disabled) onClick(); };
  return (
    <span role="button" tabIndex={disabled ? -1 : 0} aria-pressed={on} aria-disabled={disabled || undefined} aria-label={label} data-tip={tip}
      onClick={act} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") act(e); }}
      className={cn("inline-flex h-6 shrink-0 cursor-pointer items-center rounded-full px-2.5 text-[11.5px] font-medium whitespace-nowrap nums", FOCUS,
        on ? (tone === "purple" ? "bg-ap-dot-text/12 text-ap-dot-text" : "bg-ap-soft-blue text-ap-blue") : "bg-ap-inner/80 text-ap-body hover:bg-ap-inner hover:text-ap-ink", disabled && "cursor-default opacity-50")}>
      {children}
    </span>
  );
}
const Badge = ({ className, children }: { className: string; children: ReactNode }) => <span className={cn("inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[11.5px] font-medium whitespace-nowrap", className)}>{children}</span>;

function Fold({ id, open, onToggle, badges, children }: { id: PanelSection; open: boolean; onToggle: () => void; badges?: ReactNode; children: ReactNode }) {
  // Section contents mount the first time the section is opened.
  const [seen, setSeen] = useState(open);
  useEffect(() => { if (open) setSeen(true); }, [open]);
  return (
    <section data-panel-section={id} className="relative scroll-mt-0 border-b border-ap-hairline bg-ap-card">
      {open && <span aria-hidden className={cn("pointer-events-none absolute inset-y-0 left-0 z-10 w-[3px]", DOT[id])} />}
      <button type="button" aria-expanded={open} onClick={onToggle} data-tip={`section${id[0]?.toUpperCase()}${id.slice(1)}`}
        className={cn("flex h-12 min-h-0 w-full items-center gap-2.5 bg-ap-panel px-6 text-left transition-colors motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ap-blue/40",
          open ? "border-b border-ap-hairline" : "hover:bg-ap-inner/60")}>
        <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", DOT[id])} />
        <span className={cn("shrink-0 text-[14px] font-semibold transition-colors motion-reduce:transition-none", open ? "text-ap-ink" : "text-ap-body")}>{PANEL_LABEL[id]}</span>
        <span className="ml-auto flex min-w-0 items-center gap-1.5">{badges}</span>
        <ChevronDown aria-hidden className={cn("size-4 shrink-0 transition-transform motion-reduce:transition-none", open ? "rotate-180 text-ap-ink" : "text-ap-muted")} strokeWidth={1.7} />
      </button>
      <Reveal open={open}><div className="bg-ap-card px-6 pt-4 pb-5">{(seen || open) && children}</div></Reveal>
    </section>
  );
}

export function EditPanel({ open, onExpand, reveal, selected, frameIndex, frameCount, range, summary, readOnly, onResetFrame, onSaveLook, photoScope, onPhotoScope, ownText, customText, onTextScope, logoOffBrand, renderSection, onSectionOpen, photos, currentPhoto, onPickPhoto, onUpload, uploading }: {
  open: boolean;
  /** Expand the panel, optionally at a section or the Photos tab. */
  onExpand: (at?: PanelTarget) => void;
  /** Bumped by the editor to open the panel at a section. */
  reveal: { key: PanelTarget; n: number } | null;
  /** Section of the element selected on the preview. */
  selected: PanelSection | null;
  frameIndex: number; frameCount: number; range: string; summary: string; readOnly: boolean;
  onResetFrame: () => void; onSaveLook: () => void;
  photoScope: "frame" | "all"; onPhotoScope: (v: "frame" | "all") => void;
  ownText: { headline: boolean; subline: boolean }; customText: { headline: boolean; subline: boolean }; onTextScope: (el: "headline" | "subline") => void;
  logoOffBrand: boolean;
  renderSection: (k: PanelSection) => ReactNode;
  /** A section was opened by hand: select its element. */
  onSectionOpen: (k: PanelSection) => void;
  photos: PanelPhoto[]; currentPhoto: string | null; onPickPhoto: (p: PanelPhoto) => void; onUpload: () => void; uploading: boolean;
}) {
  const [tab, setTab] = useState<"settings" | "photos">("settings");
  const [opened, setOpened] = useState<PanelSection[]>(() => (selected ? [selected] : ["photo"]));
  const scroller = useRef<HTMLDivElement>(null);
  const n = reveal?.n;
  useEffect(() => {
    if (!reveal) return;
    const key = reveal.key;
    if (key === "photos") { setTab("photos"); return; }
    setTab("settings");
    setOpened((o) => (o.includes(key) ? o : [...o, key]));
    const id = requestAnimationFrame(() => scroller.current?.querySelector(`[data-panel-section="${key}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  const toggle = (k: PanelSection) => {
    const was = opened.includes(k);
    setOpened((o) => (was ? o.filter((x) => x !== k) : [...o, k]));
    if (!was) onSectionOpen(k);
  };
  const num = frameIndex + 1;
  const textBadges = (el: "headline" | "subline") => (
    <>
      {customText[el] && <Badge className="bg-ap-dot-text/12 text-ap-dot-text">Custom</Badge>}
      <HeaderPill tip="styleScope" on={ownText[el]} tone="purple" disabled={readOnly} onClick={() => onTextScope(el)}
        label={ownText[el] ? `This frame has its own ${el} style. Click to use the shared style again.` : `The ${el} style is shared by all frames. Click to give frame ${num} its own.`}>
        {ownText[el] ? `Only frame ${num}` : "All frames"}
      </HeaderPill>
    </>
  );
  const badges: Record<PanelSection, ReactNode> = {
    photo: (
      <HeaderPill tip="photoScope" on={photoScope === "all"} disabled={readOnly} onClick={() => onPhotoScope(photoScope === "all" ? "frame" : "all")}
        label={photoScope === "all" ? "Photo changes apply to all frames. Click for this frame only." : "Photo changes apply to this frame. Click to apply them to all frames."}>
        {photoScope === "all" ? "All frames" : "This frame"}
      </HeaderPill>
    ),
    background: null,
    headline: textBadges("headline"),
    subline: textBadges("subline"),
    logo: (<>{logoOffBrand && <Badge className="bg-ap-amber/10 text-ap-amber">Off brand</Badge>}<span className="shrink-0 text-[11.5px] whitespace-nowrap text-ap-muted">Whole video</span></>),
    timing: null,
  };
  const iconBtn = cn("grid size-8 min-h-0 min-w-0 shrink-0 place-items-center rounded-lg text-ap-body hover:bg-ap-panel hover:text-ap-ink disabled:opacity-35 disabled:hover:bg-transparent", FOCUS);

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col overflow-hidden border-r border-ap-hairline bg-ap-card transition-[width] duration-[280ms] ease-(--studio-ease) motion-reduce:transition-none", open ? "w-[428px]" : "w-[60px]")}>
      {!open ? (
        <nav aria-label="Edit panels" className="flex w-[60px] flex-1 flex-col items-center gap-0.5 overflow-y-auto py-2">
          <button type="button" onClick={() => onExpand()} aria-label="Show panel" title="Show panel (\)" className={cn(iconBtn, "mb-1 size-9 text-ap-ink")}><ChevronRight className="size-[18px]" strokeWidth={1.7} /></button>
          {RAIL.map(({ key, label, full, icon: Icon }) => (
            <button key={key} type="button" onClick={() => onExpand(key)} aria-label={`${full}${key === selected ? ", selected on the preview" : ""}`} data-tip={key === "photos" ? "panelPhotos" : `section${key[0]?.toUpperCase()}${key.slice(1)}`}
              className={cn("relative flex h-[50px] min-h-0 w-[54px] min-w-0 shrink-0 flex-col items-center justify-center gap-1 rounded-lg text-[10px] font-medium text-ap-body hover:bg-ap-panel hover:text-ap-ink", FOCUS)}>
              <Icon className="size-[18px]" strokeWidth={1.7} />{label}
              {key === selected && <span aria-hidden className="absolute top-1.5 right-2.5 size-1.5 rounded-full bg-ap-blue" />}
            </button>
          ))}
        </nav>
      ) : (
        <div className="flex min-h-0 w-[427px] flex-1 flex-col">
          <div className="shrink-0 px-6 pt-3 pb-3">
            <PillSwitch fill label="Panel" value={tab} onChange={setTab} options={[{ value: "settings", label: "Settings" }, { value: "photos", label: "Photos" }]} />
          </div>
          <div className="flex shrink-0 items-start gap-2 border-b border-ap-hairline px-6 pb-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-semibold tracking-[-0.01em] text-ap-ink nums">
                Frame {num} of {frameCount}
                <span className="studio-mono text-[12px] font-normal text-ap-muted">{range}</span>
              </div>
              <div className="mt-0.5 truncate text-[12.5px] text-ap-muted nums">{summary}</div>
            </div>
            <button type="button" disabled={readOnly} onClick={onResetFrame} aria-label="Reset frame" title="Reset frame" className={iconBtn}><RotateCcw className="size-4" strokeWidth={1.7} /></button>
            <button type="button" disabled={readOnly} onClick={onSaveLook} aria-label="Save as look" title="Save as look" className={iconBtn}><BookmarkPlus className="size-4" strokeWidth={1.7} /></button>
          </div>
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
            {tab === "settings" ? PANEL_SECTIONS.map((k) => (
              <Fold key={k} id={k} open={opened.includes(k)} onToggle={() => toggle(k)} badges={badges[k]}>{renderSection(k)}</Fold>
            )) : (
              <div className="px-6 pt-4 pb-8">
                <PictureTiles>
                  {photos.map((p) => (
                    <PictureTile key={p.path} selected={p.path === currentPhoto} badge={p.frames.join(", ")} disabled={readOnly}
                      aria-label={`Photo from frame ${p.frames.join(" and ")}: use on frame ${num}`} onClick={() => onPickPhoto(p)}>
                      <MediaImage path={p.path} alt="" className="size-full object-cover" />
                    </PictureTile>
                  ))}
                  <button type="button" disabled={readOnly || uploading} onClick={onUpload} aria-label="Upload a photo"
                    className={cn("grid aspect-[4/3] w-full min-h-0 min-w-0 place-items-center rounded-[10px] border border-dashed border-placeholder-border text-ap-body hover:bg-ap-panel hover:text-ap-ink disabled:opacity-50", FOCUS)}>
                    <Plus className={cn("size-5", uploading && "animate-pulse")} strokeWidth={1.7} />
                  </button>
                </PictureTiles>
                <p className="mt-3 text-[12.5px] leading-snug text-ap-muted nums">Click a photo to put it on frame {num}. You can also drop a photo straight onto the preview or a frame in the timeline.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
