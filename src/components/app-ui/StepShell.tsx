import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { SHOW_SHARE } from "@/lib/features";
import { cn } from "@/lib/utils";

export type StepKey = "format" | "photos" | "edit" | "export" | "share";
const STEPS_ALL: { key: StepKey; label: string; to: "/app/ad/$id/format" | "/app/ad/$id/photos" | "/app/ad/$id/edit" | "/app/ad/$id/export" | "/app/ad/$id/share" }[] = [
  { key: "format", label: "Format", to: "/app/ad/$id/format" },
  { key: "photos", label: "Photos", to: "/app/ad/$id/photos" },
  { key: "edit", label: "Edit", to: "/app/ad/$id/edit" },
  { key: "export", label: "Export", to: "/app/ad/$id/export" },
  { key: "share", label: "Share (optional)", to: "/app/ad/$id/share" },
];
export const STEPS = STEPS_ALL.filter((s) => SHOW_SHARE || s.key !== "share");

export type StepTitleInfo = { name: string; onRename?: ((name: string) => void) | undefined; status?: "saving" | "saved" | "error" | undefined; readOnly?: boolean | undefined };

export function AdName({ title }: { title: StepTitleInfo }) {
  const { name, onRename, status, readOnly } = title;
  return (
    <div className="flex min-w-0 items-center gap-2">
      {onRename && !readOnly ? (
        <input
          key={name}
          defaultValue={name}
          aria-label="Reel name" data-tip="reelName"
          className="min-w-0 max-w-[260px] truncate rounded-md bg-transparent px-1 text-[15px] font-semibold text-ap-ink outline-hidden focus:shadow-ap-focus"
          onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v && v !== name) onRename(v); else e.currentTarget.value = name; }}
          onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.currentTarget.value = name; e.currentTarget.blur(); } }}
        />
      ) : (
        <span className="min-w-0 truncate px-1 text-[15px] font-semibold text-ap-ink">{name}</span>
      )}
      {status && (
        <span className="hidden shrink-0 text-[13px] lg:inline">
          {status === "saving" ? <span className="text-ap-muted">Saving…</span> : status === "error" ? <span className="text-destructive">Not saved</span> : <span className="text-ap-green">✓ Saved</span>}
        </span>
      )}
    </div>
  );
}

export function StepBar({ adId, current, className }: { adId: string; current: number; className?: string }) {
  return (
    <nav aria-label="Steps" className={cn("inline-flex shrink-0 gap-[3px] rounded-full bg-ap-panel p-[3px]", className)}>
      {STEPS.map((s, i) => {
        const done = i < current;
        const on = i === current;
        if (!adId) return (
          <span key={s.key} aria-current={on ? "step" : undefined} className={cn("inline-flex min-h-0 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px]", on ? "bg-ap-soft-blue font-semibold text-ap-blue" : "text-ap-muted")}>
            <span className={cn("grid size-[18px] place-items-center rounded-full text-[11px] font-semibold nums", on ? "bg-ap-blue text-ap-card" : "bg-ap-media text-ap-muted")}>{i + 1}</span>
            {s.label}
          </span>
        );
        return (
          <Link
            key={s.key}
            to={s.to}
            params={{ id: adId }}
            aria-current={on ? "step" : undefined}
            data-tip={`step${s.key[0]?.toUpperCase()}${s.key.slice(1)}`}
            className={cn(
              "inline-flex min-h-0 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] outline-hidden focus-visible:shadow-ap-focus",
              on ? "bg-ap-soft-blue font-semibold text-ap-blue" : "text-ap-muted hover:text-ap-ink",
            )}
          >
            <span className={cn("grid size-[18px] place-items-center rounded-full text-[11px] font-semibold nums", done ? "bg-ap-green text-ap-card" : on ? "bg-ap-blue text-ap-card" : "bg-ap-media text-ap-muted")}>
              {done ? <Check className="size-[11px]" strokeWidth={2.5} /> : i + 1}
            </span>
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}
