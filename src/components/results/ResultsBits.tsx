import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RESULT_RANGES } from "@/lib/meta/reporting";
import { getMediaUrl } from "@/lib/stillframe/media";

export type RangeValue = { range: string; from: string; to: string };

/** Shared range control for both Results tabs: Last 7/28/90 days or a custom from–to. */
export function RangePicker({ value, max, onChange }: { value: RangeValue; max: string; onChange: (v: RangeValue) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-lg bg-ap-panel p-0.5" role="group" aria-label="Date range">
        {RESULT_RANGES.map((r) => (
          <button key={r.id} type="button" aria-pressed={value.range === r.id} onClick={() => onChange({ ...value, range: r.id })}
            className={`rounded-lg px-3 py-1.5 text-[13px] tabular-nums ${value.range === r.id ? "bg-ap-card font-semibold shadow-ap-soft" : "text-ap-muted"}`}>{r.label}</button>
        ))}
      </div>
      {value.range === "custom" && (
        <span className="flex items-center gap-1.5 text-[13px]">
          <input type="date" aria-label="From" value={value.from} max={value.to || max} onChange={(e) => onChange({ ...value, from: e.target.value })} className="h-9 rounded-lg border border-ap-hairline bg-ap-card px-2 tabular-nums" />
          <span className="text-ap-muted">to</span>
          <input type="date" aria-label="To" value={value.to} min={value.from} max={max} onChange={(e) => onChange({ ...value, to: e.target.value })} className="h-9 rounded-lg border border-ap-hairline bg-ap-card px-2 tabular-nums" />
        </span>
      )}
    </div>
  );
}

/** "Last synced" line with a Refresh button, the same on both tabs. */
export function SyncLine({ text, onRefresh, busy, canRefresh = true, children }: { text: string; onRefresh: () => void; busy: boolean; canRefresh?: boolean; children?: ReactNode }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-ap-muted">
      <span className="tabular-nums">{text}</span>
      {canRefresh && <Button variant="outline" size="sm" onClick={onRefresh} disabled={busy}><RefreshCw size={14} strokeWidth={1.7} className={busy ? "animate-spin motion-reduce:animate-none" : ""} /> Refresh</Button>}
      {children}
    </div>
  );
}

export function BigKpi({ label, value, note }: { label: string; value: string; note?: string | undefined }) {
  return (
    <div className="rounded border border-ap-hairline bg-ap-card p-5">
      <p className="text-[13px] text-ap-muted">{label}</p>
      <p className="mt-1 text-[30px] font-semibold tabular-nums tracking-[-0.03em]">{value}</p>
      {note && <p className="text-[12px] tabular-nums text-ap-muted">{note}</p>}
    </div>
  );
}

export function SmallKpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-ap-hairline bg-ap-card px-4 py-3">
      <div className="text-[12px] text-ap-muted">{label}</div>
      <div className="mt-1 text-[17px] font-semibold tabular-nums">{value}</div>
    </div>
  );
}

/** Thumbnail + title linking to the reel page. Storage paths are signed in the browser; https links are used as-is. */
export function ReelLinkCell({ reelKey, title, thumb }: { reelKey: string; title: string; thumb: string | null }) {
  const [src, setSrc] = useState<string | null>(thumb && /^https?:/.test(thumb) ? thumb : null);
  useEffect(() => {
    if (!thumb || /^https?:/.test(thumb)) return;
    let live = true;
    void getMediaUrl(thumb).then((u) => { if (live) setSrc(u); });
    return () => { live = false; };
  }, [thumb]);
  return (
    <Link to="/app/reel/$key" params={{ key: reelKey }} className="group inline-flex min-w-0 items-center gap-2" title={`Open ${title}`}>
      <span className="size-8 shrink-0 overflow-hidden rounded-sm bg-ap-panel">{src && <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}</span>
      <span className="truncate text-ap-blue group-hover:underline">{title}</span>
    </Link>
  );
}

export const syncedText = (at: string | number | null | undefined, timeZone?: string) =>
  at ? `Last synced ${new Date(at).toLocaleString(undefined, { ...(timeZone ? { timeZone } : {}), dateStyle: "medium", timeStyle: "short" })}` : "Not synced yet";
