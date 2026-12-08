import { Fragment, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, RefreshCw } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getMetaReport, refreshMetaReport } from "@/lib/meta/reporting.functions";
import type { Metrics, TreeNode } from "@/lib/meta/reporting";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { MetaStatusBadge } from "@/components/meta/PublishToMeta";
import { MetaActions } from "@/components/meta/MetaActions";
import { ReconnectBanner } from "@/components/meta/ReconnectBanner";
import { getMetaActivity } from "@/lib/meta/manage.functions";

export const Route = createFileRoute("/_authenticated/app/meta-ads")({
  head: () => ({
    meta: [
      { title: "Meta Ads — Gravity Pants" },
      { name: "description", content: "Spend, reach, clicks and purchases for your Facebook and Instagram ads." },
      { property: "og:title", content: "Meta Ads — Gravity Pants" },
      { property: "og:description", content: "See how your Facebook and Instagram ads perform." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MetaAdsPage,
});

const RANGES = [7, 14, 28, 90] as const;
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

function MetaAdsPage() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const load = useServerFn(getMetaReport);
  const refresh = useServerFn(refreshMetaReport);
  const qc = useQueryClient();
  const base = useQuery({ queryKey: ["meta-report-base", getWorkspaceId()], queryFn: () => load({ data: { workspaceId: getWorkspaceId() } }) });
  const until = base.data?.connected ? base.data.until : undefined;
  const q = useQuery({
    queryKey: ["meta-report", getWorkspaceId(), days, campaignId, until],
    enabled: !!until,
    queryFn: () => load({ data: { workspaceId: getWorkspaceId(), until: until!, since: shift(until!, days - 1), campaignId } }),
    refetchInterval: (query) => (query.state.data && query.state.data.connected && query.state.data.syncing ? 15_000 : false),
  });
  const r = q.data?.connected ? q.data : null;
  const [busy, setBusy] = useState(false);
  const fmt = (n: number | null, kind: "money" | "int" | "pct" | "x") => {
    if (n == null) return "—";
    if (kind === "money") return new Intl.NumberFormat(undefined, { style: "currency", currency: r?.currency ?? "USD" }).format(n);
    if (kind === "pct") return `${n.toFixed(2)}%`;
    if (kind === "x") return `${n.toFixed(2)}×`;
    return Math.round(n).toLocaleString();
  };

  const changed = () => { void qc.invalidateQueries({ queryKey: ["meta-report"] }); void qc.invalidateQueries({ queryKey: ["meta-report-base"] }); void qc.invalidateQueries({ queryKey: ["meta-activity"] }); };
  const onRefresh = async () => {
    setBusy(true);
    try {
      const res = await refresh({ data: { workspaceId: getWorkspaceId() } });
      if (!res.ok) toast.error(res.error);
      else { toast.success("Refreshing the last 3 days from Meta."); await qc.invalidateQueries({ queryKey: ["meta-report"] }); }
    } finally { setBusy(false); }
  };

  return (
    <main className="mx-auto max-w-[1100px] px-5 py-10 font-ap text-ap-ink">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold tracking-[-0.035em]">Meta Ads</h1>
          <p className="mt-1 text-[15px] text-ap-muted">
            {r?.adAccountName ? `${r.adAccountName} · ` : ""}Facebook and Instagram results{r ? ` · times in ${r.timeZone.replace(/_/g, " ")}` : ""}.
          </p>
        </div>
        {r && (
          <div className="flex flex-wrap items-center gap-2">
            {r.campaigns.length > 0 && (
              <select aria-label="Campaign" value={campaignId ?? ""} onChange={(e) => setCampaignId(e.target.value || null)} className="h-9 max-w-[220px] rounded-lg border border-ap-hairline bg-ap-card px-3 text-[14px]">
                <option value="">All campaigns</option>
                {r.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            <div className="flex rounded-lg bg-ap-panel p-0.5" role="group" aria-label="Date range">
              {RANGES.map((d) => (
                <button key={d} type="button" onClick={() => setDays(d)} aria-pressed={days === d} className={`rounded-lg px-3 py-1.5 text-[13px] tabular-nums ${days === d ? "bg-ap-card font-semibold shadow-ap-soft" : "text-ap-muted"}`}>Last {d} days</button>
              ))}
            </div>
          </div>
        )}
      </div>

      {(base.isLoading || (until && q.isLoading)) && <p className="mt-10 text-[15px] text-ap-muted">Loading your Meta results…</p>}
      {(base.isError || q.isError) && <p className="mt-10 text-[15px] text-ap-muted">Results couldn't load. Try again in a moment.</p>}
      {base.data && !base.data.connected && (
        <p className="mt-10 rounded border border-ap-hairline bg-ap-card p-8 text-center text-[15px] text-ap-muted">
          Connect Meta Ads on <Link to="/app/brand-home" className="text-ap-blue hover:underline">Brand home</Link> to see results here.
        </p>
      )}

      {r?.needsReconnect && <ReconnectBanner />}
      {r && (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px] text-ap-muted">
            <span className="tabular-nums">
              {r.syncing ? "Syncing with Meta…" : r.lastSyncedAt ? `Last synced ${new Date(r.lastSyncedAt).toLocaleString(undefined, { timeZone: r.timeZone, dateStyle: "medium", timeStyle: "short" })}` : "Not synced yet"}
            </span>
            {r.canRefresh && (
              <Button variant="outline" size="sm" onClick={onRefresh} disabled={busy || r.syncing}>
                <RefreshCw size={14} strokeWidth={1.7} /> Refresh
              </Button>
            )}
            {!r.hasPixel && <span>Purchases need a pixel. <Link to="/app/brand-home" className="text-ap-blue hover:underline">Choose one on Brand home</Link>.</span>}
            {!r.hasAdAccount && <span>Choose an ad account on <Link to="/app/brand-home" className="text-ap-blue hover:underline">Brand home</Link>.</span>}
          </div>

          {!r.hasObjects ? (
            <p className="mt-8 rounded border border-ap-hairline bg-ap-card p-8 text-center text-[15px] text-ap-muted">No Meta ads yet. Publish a reel to Meta from its page.</p>
          ) : (
            <>
              <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
                <Kpi label="Spend" value={fmt(r.totals.spend, "money")} />
                <Kpi label="Impressions" value={fmt(r.totals.impressions, "int")} />
                <Kpi label="Reach" value={fmt(r.totals.reach, "int")} />
                <Kpi label="Clicks" value={fmt(r.totals.clicks, "int")} />
                <Kpi label="CTR" value={fmt(r.totals.ctr, "pct")} />
                <Kpi label="CPC" value={fmt(r.totals.cpc, "money")} />
                <Kpi label="CPM" value={fmt(r.totals.cpm, "money")} />
                <Kpi label="Purchases" value={r.hasPixel ? fmt(r.totals.purchases, "int") : "—"} />
                <Kpi label="Purchase value" value={r.hasPixel ? fmt(r.totals.purchaseValue, "money") : "—"} />
                <Kpi label="ROAS" value={r.hasPixel ? fmt(r.totals.roas, "x") : "—"} />
              </div>

              <section className="mt-6 rounded border border-ap-hairline bg-ap-card p-4">
                <h2 className="mb-2 text-[15px] font-semibold">Daily spend</h2>
                <div className="h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={r.daily}>
                      <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} fontSize={12} stroke="var(--ap-muted)" />
                      <YAxis fontSize={12} width={48} stroke="var(--ap-muted)" />
                      <Tooltip formatter={(v: number) => fmt(v, "money")} />
                      <Line type="monotone" dataKey="spend" name="Spend" stroke="var(--ap-blue)" dot={false} strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="mt-6 overflow-x-auto rounded border border-ap-hairline bg-ap-card">
                <table className="w-full min-w-[980px] text-[13px] tabular-nums">
                  <thead className="text-left text-ap-muted">
                    <tr className="border-b border-ap-hairline">
                      <th className="px-3 py-2 font-medium">Name</th>
                      {["Spend", "Impr.", "Reach", "Clicks", "CTR", "CPC", "CPM", "Purch.", "Value", "ROAS"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>{r.tree.map((n) => <Row key={n.id} node={n} depth={0} fmt={fmt} hasPixel={r.hasPixel} isOwner={r.isOwner} canManage={r.canRefresh} onChange={changed} />)}</tbody>
                </table>
              </section>
              <Activity />
            </>
          )}
        </>
      )}
    </main>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-ap-hairline bg-ap-card px-4 py-3">
      <div className="text-[12px] text-ap-muted">{label}</div>
      <div className="mt-1 text-[20px] font-semibold tabular-nums tracking-[-0.02em]">{value}</div>
    </div>
  );
}

function Status({ s }: { s: string | null }) {
  if (!s) return null;
  return <span className="ml-2"><MetaStatusBadge status={s} /></span>;
}

type RowProps = { node: TreeNode; depth: number; fmt: (n: number | null, k: "money" | "int" | "pct" | "x") => string; hasPixel: boolean; isOwner: boolean; canManage: boolean; onChange: () => void };
function Row(props: RowProps) {
  const { node, depth, fmt, hasPixel } = props;
  const [open, setOpen] = useState(false);
  const m: Metrics = node.metrics;
  const cells: Array<[number | null, "money" | "int" | "pct" | "x", boolean?]> = [
    [m.spend, "money"], [m.impressions, "int"], [m.reach, "int"], [m.clicks, "int"], [m.ctr, "pct"], [m.cpc, "money"], [m.cpm, "money"],
    [m.purchases, "int", true], [m.purchaseValue, "money", true], [m.roas, "x", true],
  ];
  return (
    <Fragment>
      <tr className="border-b border-ap-hairline last:border-0">
        <td className="px-3 py-2" style={{ paddingLeft: 12 + depth * 20 }}>
          <span className="inline-flex items-center">
            {node.children.length > 0 ? (
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${node.name}`} className="mr-1 grid size-6 place-items-center rounded-lg hover:bg-ap-panel">
                <ChevronRight size={14} strokeWidth={1.7} className={open ? "rotate-90 transition-transform" : "transition-transform"} />
              </button>
            ) : <span className="mr-1 inline-block size-6" />}
            <span className={depth === 0 ? "font-medium" : ""}>{node.name}</span>
            <Status s={node.status} />
            <MetaActions budgetHere={node.budgetHere} level={node.level} id={node.id} name={node.name} status={node.status} isOwner={props.isOwner} canManage={props.canManage} onChange={props.onChange} />
          </span>
        </td>
        {cells.map(([v, k, needsPixel], i) => <td key={i} className="px-3 py-2 text-right">{needsPixel && !hasPixel ? "—" : fmt(v, k)}</td>)}
      </tr>
      {open && node.children.map((c) => <Row key={c.id} {...props} node={c} depth={depth + 1} />)}
    </Fragment>
  );
}

function Activity() {
  const load = useServerFn(getMetaActivity);
  const q = useQuery({ queryKey: ["meta-activity", getWorkspaceId()], queryFn: () => load({ data: { workspaceId: getWorkspaceId() } }), refetchInterval: 30_000 });
  const rows = q.data ?? [];
  return (
    <section className="mt-6 rounded border border-ap-hairline bg-ap-card p-4" aria-labelledby="meta-activity">
      <h2 id="meta-activity" className="text-[15px] font-semibold">Activity</h2>
      {q.isLoading ? <p className="mt-2 text-[13px] text-ap-muted">Loading…</p> : rows.length === 0 ? <p className="mt-2 text-[13px] text-ap-muted">No changes yet.</p> : (
        <ul className="mt-2 divide-y divide-ap-hairline">
          {rows.map((a) => (
            <li key={a.id} className="py-2 text-[13px]">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{a.who}</span>
                <span className="capitalize">{a.action}</span>
                {a.target && <span className="text-ap-muted">{a.target}</span>}
                {a.from != null && <span className="tabular-nums">{a.from} → {a.to}</span>}
                <span className={a.success ? "text-ap-muted" : "text-destructive"}>{a.success ? "Done" : "Failed"}</span>
                <time className="ml-auto tabular-nums text-ap-muted" dateTime={a.at}>{new Date(a.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>
              </div>
              {a.error && <p className="mt-0.5 text-destructive">{a.error}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
