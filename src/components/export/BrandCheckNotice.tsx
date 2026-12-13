import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Info } from "lucide-react";
import { brandCheckSummary, type BrandCheckItem } from "@/lib/stillframe/brand-check";

/** Warnings only: export stays available. */
export function BrandCheckNotice({ items, editId, onFix, busy }: { items: BrandCheckItem[]; editId: string; onFix: (item: BrandCheckItem) => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return <div className="mt-3 rounded border border-ap-hairline bg-ap-card text-[13px] text-ap-ink">
    <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left">
      <Info className="size-4 shrink-0 text-ap-amber" strokeWidth={1.7} />
      <span className="flex-1 font-medium tabular-nums">{brandCheckSummary(items.length)}</span>
      <ChevronDown className={`size-4 text-ap-muted transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.7} />
    </button>
    {open && <div className="border-t border-ap-hairline px-3 pb-3">
      <ul className="divide-y divide-ap-hairline">
        {items.map((item, i) => <li key={`${item.kind}-${item.frame}-${item.format}-${item.part}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <Link to="/app/ad/$id/edit" params={{ id: editId }} search={{ frame: (item.frame ?? 0) + 1, panel: item.part, format: item.format }} className="font-medium text-ap-blue hover:underline">
            {item.frame === null ? "All photos" : <span className="tabular-nums">Photo {item.frame + 1}</span>} · <span className="tabular-nums">{item.format}</span>
          </Link>
          <span className="min-w-0 flex-1 text-ap-body">{item.message}</span>
          {item.fix && <button type="button" disabled={busy} onClick={() => onFix(item)} className="rounded-lg px-2 py-1 font-medium text-ap-blue hover:bg-ap-blue/10 disabled:opacity-50">{item.fix.label}</button>}
        </li>)}
      </ul>
      <p className="mt-1 text-ap-muted">These are suggestions. You can export anyway.</p>
    </div>}
  </div>;
}
