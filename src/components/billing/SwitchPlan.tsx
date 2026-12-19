import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getStripeEnvironment } from "@/lib/stripe";
import { useBilling, useRefreshBilling } from "@/lib/stillframe/billing";
import { teamTrialDaysLeft } from "@/lib/stillframe/growth";
import { changePlan, type PlanChangeResult } from "@/lib/stillframe/plan-change.functions";
import { COUPONS, TEAM_TRIAL } from "@/lib/stillframe/plans-config";

export type SwitchTarget = { priceId: string; name: string; ws: string };

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Confirms a plan switch on the existing subscription: shows today's prorated charge or credit first. */
export function SwitchPlanDialog({ target, onClose }: { target: SwitchTarget | null; onClose: () => void }) {
  const change = useServerFn(changePlan);
  const refresh = useRefreshBilling();
  const { data: billing } = useBilling();
  const [quote, setQuote] = useState<PlanChangeResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setQuote(null);
    if (!target) return;
    let live = true;
    change({ data: { workspaceId: target.ws, priceId: target.priceId, preview: true, environment: getStripeEnvironment() } })
      .then((r) => { if (live) setQuote(r); })
      .catch(() => { if (live) setQuote({ error: "We couldn't price this change. Try again." }); });
    return () => { live = false; };
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  async function confirm() {
    if (!target) return;
    setBusy(true);
    try {
      const r = await change({ data: { workspaceId: target.ws, priceId: target.priceId, preview: false, environment: getStripeEnvironment() } });
      if ("error" in r) throw new Error(r.error);
      if (target.priceId.startsWith("team") && billing?.team_trial_started_at && !billing.team_trial_converted_at) {
        window.__lovableEvents?.track?.("project.team_trial_converted", {
          during_trial: !!billing.team_trial,
          days_in: Math.min(TEAM_TRIAL.days, TEAM_TRIAL.days - teamTrialDaysLeft(billing.team_trial_ends_at)),
        });
      }
      toast.success(`You're on ${target.name}. It can take a moment to show.`);
      onClose();
      // The plan arrives from the payment provider a moment later.
      [1500, 4000, 8000].forEach((ms) => setTimeout(() => void refresh(), ms));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't switch plans.");
    } finally {
      setBusy(false);
    }
  }

  const ok = quote && "ok" in quote ? quote : null;
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="w-[calc(100vw-24px)] rounded-sm sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="text-[17px]">Switch to {target?.name}?</DialogTitle>
          <DialogDescription className="text-[14px] nums" data-testid="switch-quote">
            {!quote && "Working out today's charge…"}
            {quote && "error" in quote && quote.error}
            {ok && (ok.amountDue > 0
              ? `You'll be charged ${usd(ok.amountDue)} today for the rest of this billing period, after credit for the time left on your current plan.`
              : ok.credit > 0
                ? `Nothing to pay today. ${usd(ok.credit)} from your current plan is kept as credit toward your next bills.`
                : "Nothing to pay today.")}
            {ok?.discount === "businessToTeam" && ` Includes $${COUPONS.businessToTeam.amountOff} off for ${COUPONS.businessToTeam.months} months.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="plain" className="h-11 lg:h-9" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button className="h-11 lg:h-9" disabled={!ok || busy} onClick={() => void confirm()}>{busy ? "Switching…" : "Switch plan"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
