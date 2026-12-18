import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon, PanelLeftClose, PanelLeftOpen, Shapes, TextQuote, Type, X } from "lucide-react";
import type { InspectorSection } from "./Inspector";
import { SECTION_DOT, SECTION_LABEL } from "./EditToolbar";
import { cn } from "@/lib/utils";

export type RailKey = InspectorSection;
/** Selected rail item takes its element's own colour (10% tint + colour text/icon). */
const RAIL_ON: Record<RailKey, string> = {
  background: "bg-ap-muted/10 text-ap-ink",
  photo: "bg-ap-dot-photo/10 text-ap-dot-photo",
  headline: "bg-ap-dot-text/10 text-ap-dot-text",
  subline: "bg-ap-dot-subline/10 text-ap-dot-subline",
  logo: "bg-ap-dot-logo/10 text-ap-dot-logo",
};
const RAIL: { key: RailKey; icon: typeof ImageIcon }[] = [
  { key: "photo", icon: ImageIcon },
  { key: "headline", icon: Type },
  { key: "subline", icon: TextQuote },
  { key: "logo", icon: Shapes },
];

/** True below 1000px wide, where the drawer becomes a bottom sheet. */
export function useCompactEditor() {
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

export function EditRail({ value, onChange, open, onToggle, compact, ownStyle }: { value: RailKey | null; onChange: (k: RailKey) => void; open: boolean; onToggle: () => void; compact: boolean; ownStyle: { headline: boolean; subline: boolean } }) {
  return (
    <nav aria-label="Edit panels" className={cn("flex shrink-0 bg-ap-card", compact ? "h-14 flex-row justify-around border-t border-ap-hairline" : "w-[76px] flex-col items-center gap-1 border-r border-ap-hairline py-3")}>
      {RAIL.map(({ key, icon: Icon }) => {
        const on = value === key;
        const own = (key === "headline" && ownStyle.headline) || (key === "subline" && ownStyle.subline);
        return (
          <button key={key} type="button" aria-pressed={on} onClick={() => onChange(key)} aria-label={own ? `${SECTION_LABEL[key]}, this frame has its own style` : SECTION_LABEL[key]}
            className={cn("relative flex min-h-0 min-w-0 flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-medium", compact ? "flex-1" : "h-[62px] w-[62px]", on ? RAIL_ON[key] : "text-ap-muted hover:bg-ap-panel hover:text-ap-ink")}>
            <Icon className="size-5" strokeWidth={1.7} />{SECTION_LABEL[key]}
            {own && <span aria-hidden className={cn("absolute top-2 right-2.5 size-1.5 rounded-full", SECTION_DOT[key])} />}
          </button>
        );
      })}
      {!compact && (
        <button type="button" onClick={onToggle} aria-label={open ? "Hide panel" : "Show panel"} title={`${open ? "Hide panel" : "Show panel"} (\\)`} className="mt-auto grid size-10 min-h-0 min-w-0 place-items-center rounded-lg text-ap-muted hover:bg-ap-panel hover:text-ap-ink">
          {open ? <PanelLeftClose className="size-[18px]" strokeWidth={1.7} /> : <PanelLeftOpen className="size-[18px]" strokeWidth={1.7} />}
        </button>
      )}
    </nav>
  );
}

function DrawerHead({ section, eyebrow, onClose, closeIcon, offBrand }: { section: RailKey | null; eyebrow: string; onClose: () => void; closeIcon: ReactNode; offBrand?: boolean | undefined }) {
  return (
    <div className="flex h-[60px] shrink-0 items-center justify-between gap-2 border-b border-ap-hairline px-5">
      <div className="min-w-0">
        <div className="text-[12px] font-semibold text-ap-badge nums">{eyebrow}</div>
        <div className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.015em] text-ap-ink">
          {section && <span aria-hidden className={cn("size-2.5 rounded-full", SECTION_DOT[section])} />}
          {section ? SECTION_LABEL[section] : "Nothing selected"}
          {offBrand && <span className="shrink-0 rounded-sm bg-ap-amber/10 px-1.5 py-0.5 text-[11px] font-medium text-ap-ink">Off brand</span>}
        </div>
      </div>
      <button type="button" onClick={onClose} aria-label="Hide panel" className="grid size-9 min-h-0 min-w-0 place-items-center rounded-lg text-ap-muted hover:bg-ap-panel hover:text-ap-ink">{closeIcon}</button>
    </div>
  );
}

export function EditDrawer({ open, compact, onClose, section, eyebrow, header, children, offBrand }: { open: boolean; compact: boolean; onClose: () => void; section: RailKey | null; eyebrow: string; header?: ReactNode; children: ReactNode; offBrand?: boolean | undefined }) {
  // Each panel keeps its own scroll position.
  const scroll = useRef<HTMLDivElement>(null);
  const saved = useRef<Record<string, number>>({});
  const key = section ?? "none";
  useLayoutEffect(() => {
    const el = scroll.current;
    if (el) el.scrollTop = saved.current[key] ?? 0;
  }, [key, open]);
  const body = (
    <div ref={scroll} onScroll={(e) => { saved.current[key] = e.currentTarget.scrollTop; }} className={cn("min-h-0 flex-1 overflow-y-auto", compact ? "px-4 pt-3 pb-5" : "px-5 pt-4 pb-8")}>
      {section ? children : <p className="text-[13px] text-ap-muted">Click anything on the preview, or pick an item on the left, to edit it.</p>}
    </div>
  );
  if (compact) {
    if (!open) return null;
    return (
      <div role="dialog" aria-label="Settings" className="absolute inset-x-0 bottom-0 z-30 flex max-h-[60%] flex-col rounded-t-[12px] border-t border-ap-hairline bg-ap-card shadow-ap-soft">
        {header}
        <DrawerHead offBrand={offBrand} section={section} eyebrow={eyebrow} onClose={onClose} closeIcon={<X className="size-[18px]" strokeWidth={1.7} />} />
        {body}
      </div>
    );
  }
  return (
    <aside aria-label="Settings" aria-hidden={!open} inert={!open} className={cn("shrink-0 overflow-hidden border-ap-hairline bg-ap-card transition-[width] duration-[280ms] ease-(--studio-ease) motion-reduce:transition-none", open ? "w-[352px] border-r" : "w-0")}>
      <div className="flex h-full w-[352px] flex-col" inert={!open || undefined}>
        {header}
        <DrawerHead offBrand={offBrand} section={section} eyebrow={eyebrow} onClose={onClose} closeIcon={<ChevronLeft className="size-[18px]" strokeWidth={1.7} />} />
        {body}
      </div>
    </aside>
  );
}

export { ChevronRight };
