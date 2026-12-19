import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { adStatusLabel, formatBudget } from "@/lib/google-ads/campaign";
import { getGoogleAdsCreated, getGoogleAdsReport, refreshGoogleAdsCreated } from "@/lib/google-ads/reporting.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { BigKpi, RangePicker, SmallKpi, SyncLine, syncedText, type RangeValue } from "./ResultsBits";

export function GoogleResults({ value, campaignId, onRange, onCampaign }: { value: RangeValue; campaignId: string | null; onRange: (v: RangeValue) => void; onCampaign: (id: string | null) => void }) {
  const load = useServerFn(getGoogleAdsReport);
  const workspaceId = getWorkspaceId();
  const range = value.range === "7" || value.range === "90" || value.range === "custom" ? value.range : "28";
  const q = useQuery({ queryKey: ["google-ads-report", workspaceId, range, value.from, value.to, campaignId], queryFn: () => load({ data: { workspaceId, range, from: value.from, to: value.to, campaignId } }), staleTime: 60_000, retry: false });
  const r = q.data && "account" in q.data ? q.data : null;
  const money = (n: number | null) => n === null || !r ? "—" : new Intl.NumberFormat(undefined, { style: "currency", currency: r.account.currency }).format(n);
  const number = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const pct = (n: number | null) => n === null ? "—" : `${n.toFixed(2)}%`;
  const campaigns = r?.campaigns.filter((c) => !campaignId || c.id === campaignId) ?? [];
  const state = q.data?.status;
  return <>
    <div className="mt-6 flex flex-wrap items-center gap-2">
      <RangePicker value={value} max={r?.today ?? new Date().toISOString().slice(0, 10)} onChange={onRange} />
      {r && r.campaigns.length > 0 && <select aria-label="Google Ads campaign" value={campaignId ?? ""} onChange={(e) => onCampaign(e.target.value || null)} className="h-9 max-w-[240px] rounded-lg border border-ap-hairline bg-ap-card px-3 text-[14px]">
        <option value="">All campaigns</option>{r.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>}
    </div>
    <CreatedAds workspaceId={workspaceId} />
    {q.isLoading && <p role="status" className="mt-10 text-[15px] text-ap-muted">Loading your Google Ads results…</p>}
    {(state === "disconnected" || state === "no_account" || state === "reconnect") && <section className="mt-8 rounded border border-ap-hairline bg-ap-card p-8 text-center">
      <h2 className="text-[20px] font-semibold">{state === "reconnect" ? "Reconnect Google Ads" : state === "no_account" ? "Choose your Google Ads account" : "Connect Google Ads"}</h2>
      <p className="mt-2 text-[15px] text-ap-muted">{state === "reconnect" ? "Your Google access expired. The account owner can reconnect on Channels." : state === "no_account" ? "Choose an ad account on Channels to see its results here." : "The account owner can connect your brand’s Google Ads account on Channels."}</p>
      <Button asChild className="mt-4"><Link to="/app/channels">Open Channels</Link></Button>
    </section>}
    {(q.isError || state === "error") && <section role="alert" className="mt-8 rounded border border-ap-hairline bg-ap-card p-5">
      <p className="text-[15px]">{q.data?.status === "error" ? q.data.message : "Google Ads results couldn't load. Try Refresh in a moment."}</p>
      {q.data?.status === "error" && q.data.details && <details className="mt-2 text-[13px] text-ap-muted"><summary className="cursor-pointer">Details</summary><p className="mt-1 break-words">{q.data.details}</p></details>}
      <Button variant="outline" size="sm" className="mt-3" disabled={q.isFetching} onClick={() => void q.refetch()}>Refresh</Button>
    </section>}
    {r && <>
      <SyncLine text={syncedText(r.updatedAt, r.account.timeZone)} busy={q.isFetching} onRefresh={() => void q.refetch()}>
        <span>{r.account.name} · {r.account.currency} · Times in {r.account.timeZone.replace(/_/g, " ")}</span>
      </SyncLine>
      <p className="mt-3 text-[13px] text-ap-muted">{r.since} – {r.until} · {campaignId ? "Selected campaign" : "All campaigns in this ad account"}, not just Gravity Pants reels. Google may update recent results later.</p>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <BigKpi label="Spend" value={money(r.totals.spend)} />
        <BigKpi label="Conversions" value={number(r.totals.conversions)} note="Actions counted as conversions in Google Ads" />
        <BigKpi label="ROAS" value={r.totals.roas === null ? "—" : `${r.totals.roas.toFixed(2)}×`} note="Reported conversion value ÷ spend" />
        <BigKpi label="CTR" value={pct(r.totals.ctr)} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <SmallKpi label="Impressions" value={number(r.totals.impressions)} /><SmallKpi label="Clicks" value={number(r.totals.clicks)} />
        <SmallKpi label="CPC" value={money(r.totals.cpc)} /><SmallKpi label="Conversion value" value={money(r.totals.conversionValue)} />
      </div>
      {r.totals.spend === 0 && <section className="mt-6 rounded border border-ap-hairline bg-ap-card p-6">
        <h2 className="text-[18px] font-semibold">No spend in this date range</h2>
        <p className="mt-2 text-[14px] text-ap-muted">Sending a reel adds a video to your asset library. Create a paused ad from the reel's Channels tab; it starts getting results once the account owner turns it on.</p>
      </section>}
      {r.daily.length > 0 && <section className="mt-6 rounded border border-ap-hairline bg-ap-card p-4">
        <h2 className="mb-2 text-[15px] font-semibold">Daily spend</h2>
        <div className="h-[240px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={r.daily}>
          <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} fontSize={12} stroke="var(--ap-muted)" /><YAxis fontSize={12} width={48} stroke="var(--ap-muted)" />
          <Tooltip formatter={(v: number) => money(v)} /><Line type="monotone" dataKey="spend" name="Spend" stroke="var(--ap-blue)" dot={false} strokeWidth={2} />
        </LineChart></ResponsiveContainer></div>
      </section>}
      <section className="mt-6 overflow-x-auto rounded border border-ap-hairline bg-ap-card" aria-label="Google Ads campaigns">
        {campaigns.length === 0 ? <p className="p-6 text-[14px] text-ap-muted">No campaign results in this date range. Try another range{campaignId ? " or choose All campaigns" : ""}.</p> : <table className="w-full min-w-[900px] text-[13px] tabular-nums">
          <thead className="text-left text-ap-muted"><tr className="border-b border-ap-hairline"><th className="px-3 py-3 font-medium">Campaign</th><th className="px-3 py-3 font-medium">Status</th>{["Spend", "Conversions", "ROAS", "CTR", "Impressions", "Clicks"].map((h) => <th key={h} className="px-3 py-3 text-right font-medium">{h}</th>)}</tr></thead>
          <tbody>{campaigns.map((c) => <tr key={c.id} className="border-b border-ap-hairline last:border-0"><td className="max-w-[260px] px-3 py-3 font-medium">{c.name}</td><td className="px-3 py-3 text-ap-muted">{c.status.toLowerCase().replace(/_/g, " ")}</td>{[money(c.spend), number(c.conversions), c.roas === null ? "—" : `${c.roas.toFixed(2)}×`, pct(c.ctr), number(c.impressions), number(c.clicks)].map((v, i) => <td key={i} className="px-3 py-3 text-right">{v}</td>)}</tr>)}</tbody>
        </table>}
      </section>
      <p className="mt-3 text-[12px] text-ap-muted">Conversions are not necessarily purchases. ROAS uses the conversion values configured in Google Ads. Ads are turned on and budgets changed from each reel's Channels tab, by the account owner.</p>
    </>}
  </>;
}

/** Ads made in Gravity Pants with their saved daily numbers: pulled once a day, and now on Refresh. */
function CreatedAds({ workspaceId }: { workspaceId: string }) {
  const load = useServerFn(getGoogleAdsCreated), refresh = useServerFn(refreshGoogleAdsCreated);
  const q = useQuery({ queryKey: ["google-ads-created", workspaceId], queryFn: () => load({ data: { workspaceId } }), staleTime: 60_000, retry: false });
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const pull = async () => {
    setBusy(true); setError(null);
    const r = await refresh({ data: { workspaceId } }).catch(() => ({ ok: false as const, error: "Couldn't refresh. Try again." }));
    if (!r.ok) setError(r.error);
    await q.refetch();
    setBusy(false);
  };
  const ads = q.data?.ads ?? [];
  if (!ads.length) return null;
  const n = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return <section className="mt-6 rounded border border-ap-hairline bg-ap-card" aria-label="Ads made in Gravity Pants">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
      <div className="min-w-0"><h2 className="text-[15px] font-semibold">Ads made in Gravity Pants</h2><p className="mt-0.5 text-[12px] text-ap-muted">{q.data?.updatedAt ? `Saved daily, last ${new Date(q.data.updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` : "Saved once a day. No results yet."} · Last 30 days and earlier saved days</p></div>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void pull()}>{busy ? "Refreshing…" : "Refresh"}</Button>
    </div>
    {error && <p role="alert" className="px-4 pb-3 text-[13px] text-destructive">{error}</p>}
    <div className="overflow-x-auto border-t border-ap-hairline"><table className="w-full min-w-[820px] text-[13px] tabular-nums">
      <thead className="text-left text-ap-muted"><tr className="border-b border-ap-hairline"><th className="px-3 py-3 font-medium">Ad</th><th className="px-3 py-3 font-medium">Status</th>{["Daily budget", "Impressions", "Views", "Clicks", "Conversions", "Cost"].map((h) => <th key={h} className="px-3 py-3 text-right font-medium">{h}</th>)}</tr></thead>
      <tbody>{ads.map((a) => <tr key={a.id} className="border-b border-ap-hairline last:border-0">
        <td className="max-w-[280px] px-3 py-3 font-medium">{a.projectId ? <Link to="/app/reel/$key" params={{ key: `own:${a.projectId}` }} className="text-link hover:underline">{a.name}</Link> : a.name}</td>
        <td className="px-3 py-3 text-ap-muted">{adStatusLabel(a.status)}</td>
        {[formatBudget(a.budgetMicros, a.currency), n(a.impressions), n(a.views), n(a.clicks), n(a.conversions), formatBudget(a.costMicros, a.currency)].map((v, i) => <td key={i} className="px-3 py-3 text-right">{v}</td>)}
      </tr>)}</tbody>
    </table></div>
  </section>;
}
