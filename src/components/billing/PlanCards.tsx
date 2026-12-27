import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CheckoutDialog, type CheckoutTarget } from "@/components/billing/CheckoutDialog";
import { currentWorkspaceId, isPaid, money, useBilling, useManageBilling, usePlans, type Plan } from "@/lib/stillframe/billing";
import { planChoice } from "@/lib/stillframe/plan-choice";
import { cn } from "@/lib/utils";
import { PLANS, YEARLY_LABEL, cardRows } from "@/lib/stillframe/plans-config";
import { SALE_PRICE_KEYS } from "@/lib/stillframe/plan-map";
import { SwitchPlanDialog, type SwitchTarget } from "@/components/billing/SwitchPlan";

export function PlanCards({ compact = false }: { compact?: boolean }) {
  const { data: plans } = usePlans();
  const { data: billing, isLoading: billingLoading } = useBilling();
  const navigate = useNavigate();
  const manage = useManageBilling();
  const [checkout, setCheckout] = useState<CheckoutTarget | null>(null);
  const [switching, setSwitching] = useState<SwitchTarget | null>(null);
  const paid = isPaid(billing);
  // One shared rule: switch a plan paid for here, check out when nothing is paid yet (a staff-granted plan included), otherwise Manage Billing.
  const next = planChoice(billing);

  async function choose(p: Plan) {
    if (next === "manage") return void manage();
    const ws = await currentWorkspaceId();
    if (next === "switch" && ws) return setSwitching({ priceId: p.price_id, name: p.name, ws });
    if (!ws) {
      void navigate({ to: "/signup", search: { redirect: "/pricing" } });
      return;
    }
    setCheckout({ priceId: p.price_id, ws });
  }

  return (
    <>
      <div className={cn("grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3", compact ? "gap-3" : "gap-5")}>
        {(plans ?? []).filter((p) => SALE_PRICE_KEYS.includes(p.price_id) || (paid && billing?.plan === p.id)).map((p) => {
          const current = paid && billing?.plan === p.id;
          const cta = { label: next !== "checkout" ? `Switch to ${p.name}` : `Choose ${p.name}`, variant: "plain" as const };
          const tier = p.id.replace(/_yearly$/, "");
          // Every card reads the plan file, shared with Pricing and the checkout catalogue.
          const card = PLANS.find((plan) => plan.id === tier)?.card;
          return (
            <div key={p.id} className={cn("flex flex-col rounded-sm bg-card shadow-card", compact ? "p-5" : "p-5 sm:p-7")}>
              <div className="flex items-center gap-2">
                <h3 className="text-[17px] font-semibold">{p.name}</h3>
                {p.interval === "year" && (
                  <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success-text">{YEARLY_LABEL}</span>
                )}
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className={cn("font-bold tracking-[-0.02em] nums", compact ? "text-[34px]" : "text-[44px]")}>{money(p.amount_cents)}</span>
                <span className="text-[14px] text-secondary-text">/ {p.interval}</span>
              </div>
              <div className="my-4 hairline-b" />
              <div className="space-y-2">
                {card?.lead && <p className="text-[14px] font-semibold">{card.lead}</p>}
                {(card ? cardRows(card) : []).map((r) =>
                  r.kind === "plus" ? (
                    <p key={r.text} className="pt-1 text-[13px] font-semibold text-secondary-text">{r.text}</p>
                  ) : (
                    <p key={r.text} className="flex items-start gap-2 text-[14px]">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.7} />
                      {r.text}
                    </p>
                  ),
                )}
              </div>
              <div className="flex-1" />
              <Button
                variant={current ? "plain" : cta.variant}
                disabled={current || billingLoading}
                className="mt-6 h-10 w-full"
                onClick={() => void choose(p)}
              >
                {current ? "Current Plan" : cta.label}
              </Button>
            </div>
          );
        })}
      </div>
      <CheckoutDialog checkout={checkout} onClose={() => setCheckout(null)} />
      <SwitchPlanDialog target={switching} onClose={() => setSwitching(null)} />
    </>
  );
}
