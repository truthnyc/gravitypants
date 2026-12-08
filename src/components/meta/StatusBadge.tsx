import type { ReactElement } from "react";
import { statusBadge } from "@/lib/meta/publish";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const TONE: Record<string, string> = { muted: "bg-ap-panel text-ap-muted", blue: "bg-ap-soft-blue text-ap-blue-strong", green: "bg-ap-soft-blue text-ap-green", red: "bg-destructive/10 text-destructive", amber: "bg-ap-amber-soft text-ap-amber" };

/** Shared Meta status pill for campaigns, ad sets and ads. */
export function MetaStatusBadge({ status }: { status: string | null }) {
  const b = statusBadge(status);
  return <span className={`whitespace-nowrap rounded-lg px-2 py-0.5 text-[12px] font-medium ${TONE[b.tone]}`}>{b.label}</span>;
}

/** Shows a control normally when allowed; otherwise disabled with the shared permission message as a tooltip. */
export function PermissionGate({ allowed, reason, children }: { allowed: boolean; reason: string; children: ReactElement }) {
  if (allowed) return children;
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild><span tabIndex={0} className="inline-flex cursor-not-allowed" aria-label={reason}><span className="pointer-events-none inline-flex opacity-50" aria-hidden>{children}</span></span></TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
