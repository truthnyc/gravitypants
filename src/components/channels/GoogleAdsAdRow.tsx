import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge, type StatusTone } from "@/components/app-ui/StatusBadge";
import { adStatusLabel, formatBudget, fromMicros } from "@/lib/google-ads/campaign";
import { listReelGoogleAds, pauseGoogleAd, setGoogleAdBudget, turnOnGoogleAd } from "@/lib/google-ads/campaign.functions";
import { GoogleAdsAdForm, googleAdsListKey } from "./GoogleAdsAdForm";

const TONE: Record<string, StatusTone> = { PAUSED: "amber", ENABLED: "green", REMOVED: "red" };
type Ad = { id: string; name: string; status: string; budgetMicros: number; currency: string; headline: string };
type Result = { ok: true } | { ok: false; error: string; details?: string | null };

/** Reel page: the paused ads made from this reel, with Turn on (owner, after confirming the budget), Pause and Change budget. */
export function GoogleAdsAds({ ws, id, reelName }: { ws: string; id: string; reelName: string }) {
  const list = useServerFn(listReelGoogleAds), on = useServerFn(turnOnGoogleAd), pause = useServerFn(pauseGoogleAd), budget = useServerFn(setGoogleAdBudget), qc = useQueryClient();
  const q = useQuery({ queryKey: googleAdsListKey(ws, id), queryFn: () => list({ data: { workspaceId: ws, id } }) });
  const [form, setForm] = useState(false), [confirm, setConfirm] = useState<Ad | null>(null), [edit, setEdit] = useState<Ad | null>(null), [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState<{ id: string; message: string; details?: string | null } | null>(null);
  const run = async (ad: Ad, call: () => Promise<Result>, done: string) => {
    setBusy(true); setError(null);
    const r = await call().catch((e): Result => ({ ok: false, error: e instanceof Error ? e.message : "Couldn't reach Google Ads. Try again." }));
    setBusy(false);
    if (r.ok) { toast.success(done); setConfirm(null); setEdit(null); void qc.invalidateQueries({ queryKey: googleAdsListKey(ws, id) }); void qc.invalidateQueries({ queryKey: ["google-ads-created"] }); }
    else { setConfirm(null); setEdit(null); setError({ id: ad.id, message: r.error, details: r.details ?? null }); }
  };
  if (q.isLoading) return <div className="mt-2 h-10 animate-pulse rounded-sm bg-ap-panel" />;
  if (q.isError) return <p role="alert" className="mt-1 text-[14px] text-secondary-text">Couldn't load Google Ads ads. <button type="button" className="text-link hover:underline" onClick={() => void q.refetch()}>Try again</button></p>;
  const d = q.data;
  if (!d) return null;
  return (
    <>
      {d.ads.length === 0 ? <p className="mt-1 text-[14px] text-secondary-text">None yet.</p> : (
        <ul className="mt-2 space-y-1.5">{d.ads.map((a) => (
          <li key={a.id} className="rounded-sm bg-card px-3 py-2 text-[14px] shadow-card">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
              <span className="truncate">{a.headline}</span>
              <StatusBadge label={adStatusLabel(a.status)} tone={TONE[a.status] ?? "amber"} />
            </div>
            <p className="mt-1 text-[12px] text-secondary-text"><span className="tabular-nums">{formatBudget(a.budgetMicros, a.currency)}</span> a day · {a.name}</p>
            {a.status !== "REMOVED" && (d.isOwner || (d.canManage && a.status === "ENABLED")) && <div className="mt-2 flex flex-wrap gap-2">
              {a.status === "PAUSED" && d.isOwner && <Button size="sm" data-cta="reel-google-ads-turn-on" disabled={busy} onClick={() => setConfirm(a)}>Turn on</Button>}
              {a.status === "ENABLED" && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(a, () => pause({ data: { workspaceId: ws, campaignId: a.id } }), "Ad paused")}>Pause</Button>}
              {d.isOwner && <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setAmount(String(fromMicros(a.budgetMicros))); setEdit(a); }}>Change budget</Button>}
            </div>}
            {a.status === "PAUSED" && !d.isOwner && <p className="mt-1 text-[12px] text-secondary-text">Only the account owner can turn this ad on.</p>}
            {error?.id === a.id && <div role="alert" className="mt-2 text-[13px] text-destructive"><p>{error.message}</p>{error.details && <details className="mt-1 text-secondary-text"><summary className="cursor-pointer text-[12px]">Details</summary><p className="mt-1 break-words text-[12px]">{error.details}</p></details>}</div>}
          </li>))}</ul>
      )}
      {d.canManage && <div className="mt-2"><Button size="sm" variant="outline" data-cta="reel-google-ads-new-ad" onClick={() => setForm(true)}>Create paused ad</Button></div>}
      <GoogleAdsAdForm ws={ws} id={id} reelName={reelName} open={form} onClose={() => setForm(false)} />
      <Dialog open={!!confirm} onOpenChange={(o) => { if (!o && !busy) setConfirm(null); }}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader><DialogTitle>Turn this ad on?</DialogTitle><DialogDescription asChild><div className="space-y-2 pt-1 text-[14px] text-secondary-text">
            <p>Google Ads will start showing "{confirm?.headline}" and can spend up to <strong className="tabular-nums text-foreground">{confirm ? formatBudget(confirm.budgetMicros, confirm.currency) : ""} a day</strong> from your ad account.</p>
            <p>You can pause it here or in Google Ads at any time.</p>
          </div></DialogDescription></DialogHeader>
          <DialogFooter>
            <Button variant="ghost" disabled={busy} onClick={() => setConfirm(null)}>Keep paused</Button>
            <Button disabled={busy} onClick={() => confirm && void run(confirm, () => on({ data: { workspaceId: ws, campaignId: confirm.id, confirmedBudgetMicros: confirm.budgetMicros } }), "Ad turned on")}>{busy ? "Turning on…" : `Turn on at ${confirm ? formatBudget(confirm.budgetMicros, confirm.currency) : ""} a day`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!edit} onOpenChange={(o) => { if (!o && !busy) setEdit(null); }}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader><DialogTitle>Change daily budget</DialogTitle><DialogDescription>{edit?.headline}</DialogDescription></DialogHeader>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const n = Number(amount); if (edit && n > 0) void run(edit, () => budget({ data: { workspaceId: ws, campaignId: edit.id, dailyBudget: n } }), "Budget changed"); }}>
            <label className="block text-[13px] font-medium">Daily budget ({edit?.currency})<Input className="mt-1 tabular-nums" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
            <DialogFooter><Button type="button" variant="ghost" disabled={busy} onClick={() => setEdit(null)}>Cancel</Button><Button type="submit" disabled={busy || !(Number(amount) > 0)}>Save budget</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
