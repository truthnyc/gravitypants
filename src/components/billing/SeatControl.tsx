import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getStripeEnvironment } from "@/lib/stripe";
import { type Billing, currentWorkspaceId, useRefreshBilling } from "@/lib/stillframe/billing";
import { setExtraSeats } from "@/lib/stillframe/plan-change.functions";
import { totalSeats } from "@/lib/stillframe/plan-change";
import { PLAN_LIMITS, SEAT_ADDON, seatPriceFor } from "@/lib/stillframe/plans-config";

/** Team only: add or remove extra seats. The seat price always follows the Team plan's billing period. */
export function SeatControl({ billing }: { billing: Billing }) {
  const set = useServerFn(setExtraSeats);
  const refresh = useRefreshBilling();
  const current = billing.extra_seats ?? 0;
  const [units, setUnits] = useState(current);
  const [busy, setBusy] = useState(false);
  useEffect(() => setUnits(current), [current]);

  const yearly = billing.plan.endsWith("_yearly");
  const seat = seatPriceFor(yearly ? "year" : "month");
  const per = yearly ? "year" : "month";

  async function save() {
    setBusy(true);
    try {
      const ws = await currentWorkspaceId();
      if (!ws) return;
      const r = await set({ data: { workspaceId: ws, units, environment: getStripeEnvironment() } });
      if ("error" in r) throw new Error(r.error);
      toast.success(units > current ? "Seats added. They can take a moment to show." : "Seats updated. They can take a moment to show.");
      [1500, 4000, 8000].forEach((ms) => setTimeout(() => void refresh(), ms));
    } catch (e) {
      setUnits(current);
      toast.error(e instanceof Error ? e.message : "Couldn't change seats.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="seats" className="acct-card" aria-label="Seats">
      <h2 className="text-[17px] font-semibold">Seats</h2>
      <p className="mt-1 text-[14px] text-secondary-text nums" data-testid="seat-summary">
        {totalSeats(current)} seats: {PLAN_LIMITS.team.seats} included{current > 0 ? ` + ${current} extra` : ""}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <Button variant="plain" size="icon" aria-label="One fewer extra seat" disabled={busy || units <= 0} onClick={() => setUnits((u) => Math.max(0, u - 1))}><Minus strokeWidth={1.7} /></Button>
          <span className="w-10 text-center text-[17px] font-semibold nums" aria-live="polite" aria-label="Extra seats">{units}</span>
          <Button variant="plain" size="icon" aria-label="One more extra seat" disabled={busy || units >= SEAT_ADDON.max} onClick={() => setUnits((u) => Math.min(SEAT_ADDON.max, u + 1))}><Plus strokeWidth={1.7} /></Button>
        </div>
        <span className="text-[14px] text-secondary-text nums">extra {units === 1 ? "seat" : "seats"} · ${seat.price}/{per} each</span>
        <Button className="ml-auto" disabled={busy || units === current} onClick={() => void save()}>{busy ? "Saving…" : "Save seats"}</Button>
      </div>
      <p className="mt-2 text-[12px] text-secondary-text">Added seats are charged today for the rest of this billing period. Removed seats leave a credit on your next bill.</p>
    </section>
  );
}
