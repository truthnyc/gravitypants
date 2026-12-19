import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, fmtDate, PageTitle, Pill } from "@/components/admin/AdminShell";
import { adminListShopifyStores, adminSetShopPlan, type ShopifyStoreRow } from "@/lib/stillframe/admin.functions";
import { limitsFor, STAFF_PLAN_HANDLES, type PlanHandle, type StaffPlanHandle } from "@/lib/shopify/app-pricing";

export const Route = createFileRoute("/_authenticated/admin/shopify-stores")({
  head: () => ({ meta: [
    { title: "Shopify stores — Gravity Pants" },
    { name: "description", content: "Private list of connected Shopify stores and their plans." },
    { property: "og:title", content: "Shopify stores — Gravity Pants" },
    { property: "og:description", content: "Private list of connected Shopify stores and their plans." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ShopifyStores,
});

const planName = (h: string) => limitsFor(h as PlanHandle).name;

function ShopifyStores() {
  const list = useServerFn(adminListShopifyStores);
  const setPlan = useServerFn(adminSetShopPlan);
  const { data, isLoading, refetch } = useQuery({ queryKey: ["admin", "shopify-stores"], queryFn: () => list() });
  const [target, setTarget] = useState<ShopifyStoreRow | null>(null);
  const [plan, setPlanChoice] = useState<StaffPlanHandle>("team");
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = data ?? [];
  const open = (r: ShopifyStoreRow) => { setTarget(r); setPlanChoice(r.staffPlan); setUntil(r.staffUntil ? r.staffUntil.slice(0, 10) : ""); };
  const save = async () => {
    if (!target) return;
    setBusy(true);
    try {
      const r = await setPlan({ data: { shop: target.shop, plan, until: plan !== "free" && until ? until : null } });
      if ("error" in r) toast.error(r.error);
      else { toast.success(`${target.name} is now on ${planName(plan)}`); setTarget(null); void refetch(); }
    } catch { toast.error("That didn't work. Check the end date is in the future and try again."); } finally { setBusy(false); }
  };
  return (
    <>
      <PageTitle title="Shopify stores" sub="Stores on the App Store app are billed by Shopify. Stores on the custom app can't have a Shopify subscription, so their plan is set here." />
      <Card className="p-0">
        {isLoading ? <p className="p-5 text-[14px] text-secondary-text">Loading…</p> : rows.length === 0 ? (
          <p className="p-5 text-[14px] text-secondary-text">No stores are connected yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead>
                <tr className="hairline-b text-[13px] text-secondary-text">
                  {["Store", "App", "Plan", "Plan ends", "Connected", ""].map((h, i) => <th key={i} className="whitespace-nowrap px-4 py-3 font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const custom = r.app === "custom";
                  return (
                    <tr key={r.shop} className="hairline-b last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-medium">{r.name}</div>
                        <div className="text-secondary-text">{r.shop}{r.uninstalledAt && " · uninstalled"}</div>
                      </td>
                      <td className="px-4 py-3">{custom ? <Pill>Custom app</Pill> : <Pill tone="good">App Store app</Pill>}</td>
                      <td className="px-4 py-3">
                        {r.source === "web" ? "Gravity Pants account" : planName(custom ? r.staffPlan : r.plan)}
                        {r.source !== "web" && <div className="text-secondary-text">{custom ? "Set by staff" : "Shopify subscription"}</div>}
                      </td>
                      <td className="px-4 py-3 nums">{custom && r.staffPlan !== "free" ? (r.staffUntil ? fmtDate(r.staffUntil) : "No end date") : "—"}</td>
                      <td className="px-4 py-3 nums">{fmtDate(r.installedAt)}</td>
                      <td className="px-4 py-3 text-right">{custom && <Button variant="plain" size="sm" onClick={() => open(r)}>Set plan</Button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Dialog open={!!target} onOpenChange={(o) => !o && !busy && setTarget(null)}>
        <DialogContent className="w-[calc(100vw-24px)] rounded-sm sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-[17px]">Set the plan for {target?.name}</DialogTitle>
            <DialogDescription className="text-[14px]">The store gets this plan's exports straight away. Leave the end date empty for no end date; after an end date it returns to Free.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-[14px]">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Plan">
              {STAFF_PLAN_HANDLES.map((p) => (
                <Button key={p} variant={plan === p ? "default" : "plain"} size="sm" aria-pressed={plan === p} onClick={() => setPlanChoice(p)}>{planName(p)}</Button>
              ))}
            </div>
            {plan !== "free" && (
              <label className="flex items-center gap-2">
                <span className="text-secondary-text">Ends on</span>
                <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className="h-8 w-40" aria-label="End date" />
                {until && <Button variant="plain" size="sm" onClick={() => setUntil("")}>No end date</Button>}
              </label>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="plain" disabled={busy} onClick={() => setTarget(null)}>Cancel</Button>
            <Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save plan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
