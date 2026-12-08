import type { ReactElement } from "react";
import { statusBadge } from "@/lib/meta/publish";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { StatusBadge, type StatusTone } from "@/components/app-ui/StatusBadge";

const TONE: Record<string, StatusTone> = { muted: "grey", blue: "amber", green: "green", red: "red", amber: "amber" };

/** Shared Meta status pill for campaigns, ad sets and ads. */
export function MetaStatusBadge({ status }: { status: string | null }) {
  const b = statusBadge(status);
  return <StatusBadge label={b.label} tone={TONE[b.tone] ?? "grey"} />;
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
