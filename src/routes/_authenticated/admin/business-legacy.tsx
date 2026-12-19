import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, fmtDate, PageTitle, Pill, planLabel } from "@/components/admin/AdminShell";
import { adminListBusinessLegacy, adminSendBusinessOffer, type BusinessLegacyRow } from "@/lib/stillframe/admin.functions";
import { offerDaysLeft, offerState } from "@/lib/stillframe/business-offer";
import { BUSINESS_OFFER } from "@/lib/stillframe/plans-config";

export const Route = createFileRoute("/_authenticated/admin/business-legacy")({
  head: () => ({ meta: [
    { title: "Business (legacy) — Gravity Pants" },
    { name: "description", content: "Private list of customers on the retired Business plan." },
    { property: "og:title", content: "Business (legacy) — Gravity Pants" },
    { property: "og:description", content: "Private list of customers on the retired Business plan." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: BusinessLegacy,
});

function Choice({ r }: { r: BusinessLegacyRow }) {
  const s = offerState({ sentAt: r.sentAt, choice: r.choice });
  if (s === "chose_team") return <><Pill tone="good">Team</Pill><span className="ml-2 text-secondary-text nums">{fmtDate(r.chosenAt)}</span></>;
  if (s === "chose_starter") return <><Pill tone="good">Starter</Pill><span className="ml-2 text-secondary-text nums">{fmtDate(r.chosenAt)}</span></>;
  if (s === "overdue") return <Pill tone="bad">No choice after {BUSINESS_OFFER.days} days</Pill>;
  return <span className="text-secondary-text">None yet</span>;
}

function BusinessLegacy() {
  const list = useServerFn(adminListBusinessLegacy);
  const send = useServerFn(adminSendBusinessOffer);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin", "business-legacy"], queryFn: () => list() });
  const [target, setTarget] = useState<BusinessLegacyRow | null>(null);
  const [busy, setBusy] = useState(false);
  const rows = data ?? [];
  const confirm = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const r = await send({ data: { workspaceId: target.id } });
      if ("error" in r) toast.error(r.error);
      else toast.success(`Offer sent to ${r.email}`);
      setTarget(null);
      void refetch();
    } catch { toast.error("That didn't work. Try again."); } finally { setBusy(false); }
  };
  return (
    <>
      <PageTitle title="Business (legacy)" sub={`Customers on the retired Business plan and what they chose. Nobody is moved automatically; ${BUSINESS_OFFER.days} days run from the offer email.`} />
      <Card className="p-0">
        {isLoading ? <p className="p-5 text-[14px] text-secondary-text">Loading…</p> : rows.length === 0 ? (
          <p className="p-5 text-[14px] text-secondary-text">Nobody is on the Business plan.</p>
        ) : (
          <table className="w-full min-w-[860px] text-left text-[14px]">
            <thead>
              <tr className="hairline-b text-[13px] text-secondary-text">
                {["Workspace", "Plan", "Renews on", "Offer sent", "Days left", "Choice"].map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const left = offerDaysLeft(r.sentAt);
                const canSend = r.onBusiness && !r.comp && !r.sentAt && !r.choice;
                return (
                  <tr key={r.id} className="hairline-b last:border-0">
                    <td className="px-4 py-3">
                      <Link to="/admin/clients/$id" params={{ id: r.id }} className="font-medium text-primary hover:underline">{r.name}</Link>
                      <div className="text-secondary-text">{r.ownerEmail}</div>
                    </td>
                    <td className="px-4 py-3">{planLabel(r.plan)}{r.comp && " (free)"}{!r.onBusiness && <span className="text-secondary-text"> · moved</span>}</td>
                    <td className="px-4 py-3 nums">{fmtDate(r.renewsAt)}{r.endsAtPeriodEnd && <span className="text-secondary-text"> · ends</span>}</td>
                    <td className="px-4 py-3 nums">
                      {r.sentAt ? fmtDate(r.sentAt) : canSend
                        ? <Button variant="plain" size="sm" onClick={() => setTarget(r)}>Send offer</Button>
                        : <span className="text-secondary-text">Not sent</span>}
                    </td>
                    <td className="px-4 py-3 nums">{r.choice || left == null ? "—" : left}</td>
                    <td className="px-4 py-3"><Choice r={r} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      <Dialog open={!!target} onOpenChange={(o) => !o && !busy && setTarget(null)}>
        <DialogContent className="w-[calc(100vw-24px)] rounded-sm sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-[17px]">Send the Business options email?</DialogTitle>
            <DialogDescription className="text-[14px]">
              It goes to {target?.ownerEmail || "the workspace owner"} once and starts their {BUSINESS_OFFER.days} days. Their plan does not change unless they choose.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="plain" disabled={busy} onClick={() => setTarget(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => void confirm()}>{busy ? "Sending…" : "Send offer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
