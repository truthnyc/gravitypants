import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { SwitchPlanDialog, type SwitchTarget } from "@/components/billing/SwitchPlan";
import { useMyWorkspaces } from "@/components/stillframe/WorkspaceSwitcher";
import { billingKey, useBilling } from "@/lib/stillframe/billing";
import { BUSINESS_BANNER, OFFER, OFFER_LINES, canTakeOffer, offerDeadline, offerPriceId, showBusinessBanner, type OfferChoice } from "@/lib/stillframe/business-offer";
import { peekWorkspaceId } from "@/lib/stillframe/workspace";

function useOffer() {
  const { data: billing } = useBilling();
  const { data: workspaces } = useMyWorkspaces();
  const role = workspaces?.find((w) => w.id === peekWorkspaceId())?.role;
  const canManage = role === "owner" || role === "admin";
  const [target, setTarget] = useState<SwitchTarget | null>(null);
  const open = (choice: OfferChoice) => {
    const ws = peekWorkspaceId();
    if (ws) setTarget({ priceId: offerPriceId(choice), name: choice === "team" ? "Team" : "Starter", ws });
  };
  return { billing, canManage, open, dialog: <SwitchPlanDialog target={target} onClose={() => setTarget(null)} /> };
}

/** Business workspaces only, under the signed-in top bar: the two ways off the retired plan. */
export function BusinessOfferBanner() {
  const { billing, canManage, open, dialog } = useOffer();
  const qc = useQueryClient();
  const dismiss = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("dismiss_business_banner", { _ws: peekWorkspaceId() as string });
      if (error || data !== true) throw error ?? new Error("Not saved");
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: billingKey }),
    onError: () => toast.error("Couldn't hide this. Try again."),
  });
  if (!showBusinessBanner(billing, canManage)) return null;
  return (
    <div role="region" aria-label="Business plan options" className="border-t border-ap-hairline bg-ap-blue/10 tracking-normal">
      <div className="mx-auto grid max-w-[1280px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-2.5 md:px-6 lg:flex">
        <p className="min-w-0 flex-1 text-[14px] text-ap-ink nums"><strong className="font-semibold">{BUSINESS_BANNER.title}</strong> {BUSINESS_BANNER.body}</p>
        <button type="button" aria-label="Dismiss" disabled={dismiss.isPending} onClick={() => dismiss.mutate()}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-ap-body outline-hidden hover:bg-ap-blue/10 focus-visible:shadow-ap-focus lg:order-last">
          <X strokeWidth={1.7} className="size-4" />
        </button>
        <div className="col-span-2 flex shrink-0 flex-wrap gap-2">
          <Button className="h-9" onClick={() => open("team")}>{BUSINESS_BANNER.team}</Button>
          <Button variant="plain" className="h-9" onClick={() => open("starter")}>{BUSINESS_BANNER.starter}</Button>
        </div>
      </div>
      {dialog}
    </div>
  );
}

/** The same two options on Billing, with the date to choose by; `auto` opens one straight from the email's button. */
export function BusinessOfferCard({ auto }: { auto?: OfferChoice | undefined }) {
  const { billing, canManage, open, dialog } = useOffer();
  const can = canTakeOffer(billing, canManage);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!auto || !can || opened) return;
    setOpened(true);
    open(auto);
  }, [auto, can, opened]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!can) return null;
  const deadline = offerDeadline(billing?.business_offer_sent_at);
  return (
    <section className="acct-card" aria-label="Business plan options">
      <h2 className="text-[17px] font-semibold">{BUSINESS_BANNER.title}</h2>
      <p className="mt-1 text-[14px] text-secondary-text nums">
        Nothing changes unless you choose. You stay on Business at its current price until you do.
        {deadline && ` Please choose by ${deadline.toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}.`}
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-[14px] font-semibold nums">Team for ${OFFER.teamNow}/month for {OFFER.teamMonths} months, then ${OFFER.teamLater}</p>
          <p className="mt-1 text-[13px] text-secondary-text nums">{OFFER_LINES.team}</p>
          <Button className="mt-3" onClick={() => open("team")}>{BUSINESS_BANNER.team}</Button>
        </div>
        <div>
          <p className="text-[14px] font-semibold nums">Starter for ${OFFER.starter}/month</p>
          <p className="mt-1 text-[13px] text-secondary-text nums">{OFFER_LINES.starter}</p>
          <Button variant="plain" className="mt-3" onClick={() => open("starter")}>{BUSINESS_BANNER.starter}</Button>
        </div>
      </div>
      <p className="mt-4 text-[13px] text-secondary-text">You'll see the exact amount before you confirm, and time left on Business is credited.</p>
      {dialog}
    </section>
  );
}
