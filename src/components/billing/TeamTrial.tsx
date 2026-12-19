import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { billingKey, useBilling } from "@/lib/stillframe/billing";
import { TEAM_TRIAL_CTA, packNudge, packNudgeText, teamTrialDaysLeft, teamTrialLabel, type PackPurchase, type TeamTrialStatus } from "@/lib/stillframe/growth";
import { usePlanAccess } from "@/lib/stillframe/plan";
import { TEAM_TRIAL } from "@/lib/stillframe/plans-config";
import { peekWorkspaceId } from "@/lib/stillframe/workspace";

export type TrialSource = "pack_nudge" | "billing" | "upgrade_prompt";

/** Whether this workspace can start its one-time Team trial; the database decides, this only reads it. */
export function useTeamTrial() {
  const ws = peekWorkspaceId();
  const qc = useQueryClient();
  const status = useQuery({
    queryKey: [...billingKey, "team-trial", ws],
    enabled: !!ws,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("team_trial_status", { _ws: ws as string });
      if (error) throw error;
      return data as unknown as TeamTrialStatus;
    },
  });
  const start = useMutation({
    mutationFn: async (source: TrialSource) => {
      const { data, error } = await supabase.rpc("start_team_trial", { _ws: ws as string });
      if (error) throw error;
      const res = data as unknown as TeamTrialStatus;
      if (!res.started) throw new Error("The Team trial isn't available for this workspace.");
      window.__lovableEvents?.track?.("project.team_trial_started", { source });
      return res;
    },
    onSuccess: () => {
      toast.success(`Your ${TEAM_TRIAL.days}-day Team trial has started.`);
      void qc.invalidateQueries({ queryKey: billingKey });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't start the trial. Try again."),
  });
  return { status: status.data, start };
}

/** "Try Team free for 14 days": shown only when the workspace can start the trial. */
export function TeamTrialButton({ source, className, onStarted }: { source: TrialSource; className?: string; onStarted?: () => void }) {
  const { status, start } = useTeamTrial();
  if (!status?.eligible) return null;
  return (
    <Button className={className} disabled={start.isPending} onClick={() => start.mutate(source, { onSuccess: () => onStarted?.() })}>
      {start.isPending ? "Starting…" : TEAM_TRIAL_CTA}
    </Button>
  );
}

/** Days left on the Team trial, in the signed-in top bar. */
export function TeamTrialBadge() {
  const { data: billing } = useBilling();
  if (!billing?.team_trial || teamTrialDaysLeft(billing.team_trial_ends_at) <= 0) return null;
  const label = teamTrialLabel(billing.team_trial_ends_at);
  return (
    <Link to="/pricing" title="Switch to Team to keep it after the trial" aria-label={label}
      className="inline-flex h-8 shrink-0 items-center rounded-lg bg-ap-blue/10 px-2.5 text-[13px] font-medium tracking-normal text-ap-blue outline-hidden hover:bg-ap-blue/15 focus-visible:shadow-ap-focus nums">
      <span className="lg:hidden xl:inline">{label}</span>
      <span className="hidden lg:inline xl:hidden" aria-hidden="true">{label.replace("Team trial · ", "Trial · ")}</span>
    </Link>
  );
}

const SHOWN_KEY = "gp-pack-nudge-shown";

/** Dismissible banner under the signed-in top bar once a Starter workspace keeps buying packs. */
export function PackNudgeBanner() {
  const { data: billing } = useBilling();
  const { data: access } = usePlanAccess();
  const { status } = useTeamTrial();
  const qc = useQueryClient();
  const payer = billing?.source_workspace_id ?? null;
  const starter = access?.tier === "starter" && !access.admin;
  const purchases = useQuery({
    queryKey: [...billingKey, "packs", payer],
    enabled: !!payer && starter,
    queryFn: async () => {
      const { data, error } = await supabase.from("export_pack_purchases").select("id, amount_cents, created_at")
        .eq("workspace_id", payer as string).order("created_at", { ascending: false }).limit(20);
      if (error) throw error;
      return (data ?? []) as PackPurchase[];
    },
  });
  const nudge = starter ? packNudge(purchases.data ?? [], { tier: access?.tier, dismissedAt: billing?.pack_nudge_dismissed_at ?? null }) : null;
  const dismiss = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("dismiss_pack_nudge", { _ws: peekWorkspaceId() as string });
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKey }),
    onError: () => toast.error("Couldn't hide this. Try again."),
  });
  const key = nudge?.key;
  const spent = nudge?.spentCents;
  useEffect(() => {
    if (!key || spent == null) return;
    try {
      if (window.localStorage.getItem(SHOWN_KEY) === key) return;
      window.localStorage.setItem(SHOWN_KEY, key);
    } catch { /* private mode: still count it */ }
    window.__lovableEvents?.track?.("project.pack_nudge_shown", { spent_usd: Math.round(spent / 100) });
  }, [key, spent]);
  if (!nudge) return null;
  return (
    <div role="region" aria-label="Team plan suggestion" className="border-t border-ap-hairline bg-ap-blue/10 tracking-normal">
      <div className="mx-auto grid max-w-[1280px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 md:px-6 sm:flex">
        <p className="min-w-0 flex-1 text-[14px] text-ap-ink nums">{packNudgeText(nudge.spentCents)}</p>
        <button type="button" aria-label="Dismiss" disabled={dismiss.isPending} onClick={() => dismiss.mutate()}
          className="order-none grid size-8 shrink-0 place-items-center rounded-lg text-ap-body outline-hidden hover:bg-ap-blue/10 focus-visible:shadow-ap-focus sm:order-last">
          <X strokeWidth={1.7} className="size-4" />
        </button>
        <div className="col-span-2 shrink-0">
          {status?.eligible
            ? <TeamTrialButton source="pack_nudge" className="h-9" />
            : <Button asChild className="h-9"><Link to="/pricing">Choose Team</Link></Button>}
        </div>
      </div>
    </div>
  );
}
