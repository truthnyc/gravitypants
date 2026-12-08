import { Fragment, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip as Tip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { goLive } from "@/lib/meta/publish.functions";
import { getMetaReport, refreshMetaReport } from "@/lib/meta/reporting.functions";
import { rangeDates, type Metrics, type TreeNode } from "@/lib/meta/reporting";
import { getMetaActivity, type MetaActivity } from "@/lib/meta/manage.functions";
import { ownerOnly } from "@/lib/meta/permissions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { MetaStatusBadge, PermissionGate } from "@/components/meta/StatusBadge";
import { MetaActions } from "@/components/meta/MetaActions";
import { ReconnectBanner } from "@/components/meta/ReconnectBanner";
import { BigKpi, RangePicker, ReelLinkCell, SmallKpi, SyncLine, syncedText, type RangeValue } from "./ResultsBits";

type Fmt = (n: number | null, k: "money" | "int" | "pct" | "x") => string;

export function MetaResults({ value, campaignId, onRange, onCampaign }: { value: RangeValue; campaignId: string | null; onRange: (v: RangeValue) => void; onCampaign: (id: string | null) => void }) {
  const load = useServerFn(getMetaReport);
  const refresh = useServerFn(refreshMetaReport);
  const qc = useQueryClient();
  const base = useQuery({ queryKey: ["meta-report-base", getWorkspaceId()], queryFn: () => load({ data: { workspaceId: getWorkspaceId() } }) });
  const today = base.data?.connected ? base.data.until : undefined;
  const dates = today ? rangeDates(value.range, today, value.from, value.to) : null;
  const q = useQuery({
    queryKey: ["meta-report", getWorkspaceId(), dates?.since, dates?.until, campaignId],
    enabled: !!dates,
    queryFn: () => load({ data: { workspaceId: getWorkspaceId(), since: dates!.since, until: dates!.until, campaignId } }),
    refetchInterval: (query) => (query.state.data && query.state.data.connected && query.state.data.syncing ? 15_000 : false),
  });
  const r = q.data?.connected ? q.data : null;
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const fmt: Fmt = (n, kind) => {
    if (n == null) return "—";
    if (kind === "money") return new Intl.NumberFormat(undefined, { style: "currency", currency: r?.currency ?? "USD" }).format(n);
    if (kind === "pct") return `${n.toFixed(2)}%`;
    if (kind === "x") return `${n.toFixed(2)}×`;
    return Math.round(n).toLocaleString();
  };
  const changed = () => { for (const k of ["meta-report", "meta-report-base", "meta-activity"]) void qc.invalidateQueries({ queryKey: [k] }); };
  const onRefresh = async () => {
    setBusy(true);
    try {
      const res = await refresh({ data: { workspaceId: getWorkspaceId() } });
      if (!res.ok) toast.error(res.error);
      else { toast.success("Refreshing the last 3 days from Meta."); changed(); }
    } finally { setBusy(false); }
  };
  const noSpend = !!r && r.totals.spend === 0;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <RangePicker value={value} max={today ?? new Date().toISOString().slice(0, 10)} onChange={onRange} />
        {r && r.campaigns.length > 0 && (
          <select aria-label="Campaign" value={campaignId ?? ""} onChange={(e) => onCampaign(e.target.value || null)} className="h-9 max-w-[240px] rounded-lg border border-ap-hairline bg-ap-card px-3 text-[14px]">
            <option value="">All campaigns</option>
            {r.campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
      </div>

      {(base.isLoading || (dates && q.isLoading)) && <p className="mt-10 text-[15px] text-ap-muted">Loading your Meta results…</p>}
      {(base.isError || q.isError) && <p className="mt-10 text-[15px] text-ap-muted">Results couldn't load. Try again in a moment.</p>}
      {base.data && !base.data.connected && (
        <div className="mt-10 rounded border border-ap-hairline bg-ap-card p-8 text-center text-[15px] text-ap-muted">
          Connect Meta Ads in Channels to publish reels as ads and see results here.
          <div className="mt-4"><Button asChild><Link to="/app/channels">Connect Meta Ads</Link></Button></div>
        </div>
      )}

      {r?.needsReconnect && <ReconnectBanner />}
      {r && (
        <>
          <SyncLine text={r.syncing ? "Syncing with Meta…" : syncedText(r.lastSyncedAt, r.timeZone)} onRefresh={onRefresh} busy={busy || r.syncing} canRefresh={r.canRefresh}>
            <span>Times in {r.timeZone.replace(/_/g, " ")}{r.adAccountName ? ` · ${r.adAccountName}` : ""}</span>
            {!r.hasPixel && <span>Purchases need a pixel. <Link to="/app/channels" className="text-ap-blue hover:underline">Choose one in Channels</Link>.</span>}
            {!r.hasAdAccount && <span>Choose an ad account on <Link to="/app/channels" className="text-ap-blue hover:underline">Channels</Link>.</span>}
          </SyncLine>

          {!r.hasObjects ? (
            <p className="mt-8 rounded border border-ap-hairline bg-ap-card p-8 text-center text-[15px] text-ap-muted">No Meta ads yet. Publish a reel to Meta from its page.</p>
          ) : (
            <>
              {noSpend ? (
                <section className="mt-6 rounded border border-ap-hairline bg-ap-card p-8 text-center">
                  <h2 className="text-[20px] font-semibold">No spend yet. Your ads are paused.</h2>
                  <p className="mt-2 text-[15px] text-ap-muted">Numbers appear the morning after your ad starts.</p>
                  <div className="mt-5 flex justify-center">
                    <PermissionGate allowed={r.isOwner && !!r.goLiveAdId} reason={r.isOwner ? "No paused ad with a reel to start." : ownerOnly("make ads live")}>
                      <GoLiveButton adId={r.goLiveAdId} onDone={changed} />
                    </PermissionGate>
                  </div>
                </section>
              ) : (
                <>
                  <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
                    <BigKpi label="Spend" value={fmt(r.totals.spend, "money")} />
                    <BigKpi label="Purchases" value={r.hasPixel ? fmt(r.totals.purchases, "int") : "—"} />
                    <BigKpi label="ROAS" value={r.hasPixel ? fmt(r.totals.roas, "x") : "—"} note="Purchase value ÷ spend" />
                    <BigKpi label="CTR" value={fmt(r.totals.ctr, "pct")} />
                  </div>
                  <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-ap-muted hover:text-ap-ink">
                    <ChevronDown size={14} strokeWidth={1.7} className={`transition-transform motion-reduce:transition-none ${more ? "rotate-180" : ""}`} /> More metrics
                  </button>
                  {more && (
                    <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-6">
                      <SmallKpi label="Impressions" value={fmt(r.totals.impressions, "int")} />
                      <SmallKpi label="Reach" value={fmt(r.totals.reach, "int")} />
                      <SmallKpi label="Clicks" value={fmt(r.totals.clicks, "int")} />
                      <SmallKpi label="CPC" value={fmt(r.totals.cpc, "money")} />
                      <SmallKpi label="CPM" value={fmt(r.totals.cpm, "money")} />
                      <SmallKpi label="Purchase value" value={r.hasPixel ? fmt(r.totals.purchaseValue, "money") : "—"} />
                    </div>
                  )}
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
                </>
              )}

              <section className="mt-6 overflow-x-auto rounded border border-ap-hairline bg-ap-card">
                <table className="w-full min-w-[1080px] text-[13px] tabular-nums">
                  <thead className="text-left text-ap-muted">
                    <tr className="border-b border-ap-hairline">
                      <th className="px-3 py-2 font-medium">Name</th>
                      <th className="px-3 py-2 font-medium">Reel</th>
                      <th className="px-3 py-2 font-medium">Controls</th>
                      {["Spend", "Purch.", "ROAS", "CTR", "Impr.", "Clicks"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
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
    </>
  );
}

type RowProps = { node: TreeNode; depth: number; fmt: Fmt; hasPixel: boolean; isOwner: boolean; canManage: boolean; onChange: () => void };
function Row(props: RowProps) {
  const { node, depth, fmt, hasPixel } = props;
  const [open, setOpen] = useState(false);
  const m: Metrics = node.metrics;
  const cells: Array<[number | null, "money" | "int" | "pct" | "x", boolean?]> = [[m.spend, "money"], [m.purchases, "int", true], [m.roas, "x", true], [m.ctr, "pct"], [m.impressions, "int"], [m.clicks, "int"]];
  return (
    <Fragment>
      <tr className="border-b border-ap-hairline last:border-0">
        <td className="px-3 py-2" style={{ paddingLeft: 12 + depth * 20 }}>
          <span className="inline-flex items-center gap-2">
            {node.children.length > 0 ? (
              <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${node.name}`} className="grid size-6 place-items-center rounded-lg hover:bg-ap-panel">
                <ChevronRight size={14} strokeWidth={1.7} className={open ? "rotate-90 transition-transform" : "transition-transform"} />
              </button>
            ) : <span className="inline-block size-6" />}
            <span className={depth === 0 ? "font-medium" : ""}>{node.name}</span>
            {node.status && <MetaStatusBadge status={node.status} />}
          </span>
        </td>
        <td className="max-w-[220px] px-3 py-2">{node.reel ? <ReelLinkCell reelKey={node.reel.key} title={node.reel.title} thumb={node.reel.thumb} /> : <span className="text-ap-muted">—</span>}</td>
        <td className="px-3 py-2">
          <MetaActions inline budgetHere={node.budgetHere} level={node.level} id={node.id} name={node.name} status={node.status} isOwner={props.isOwner} canManage={props.canManage} onChange={props.onChange} />
        </td>
        {cells.map(([v, k, needsPixel], i) => <td key={i} className="px-3 py-2 text-right">{needsPixel && !hasPixel ? "—" : fmt(v, k)}</td>)}
      </tr>
      {open && node.children.map((c) => <Row key={c.id} {...props} node={c} depth={depth + 1} />)}
    </Fragment>
  );
}

function Activity() {
  const load = useServerFn(getMetaActivity);
  const [page, setPage] = useState(0);
  const [showResolved, setShowResolved] = useState(false);
  const q = useQuery({ queryKey: ["meta-activity", getWorkspaceId(), page], queryFn: () => load({ data: { workspaceId: getWorkspaceId(), page } }), refetchInterval: 30_000 });
  const rows = q.data?.rows ?? [];
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / q.data.pageSize)) : 1;
  const open = rows.filter((a) => !a.resolved);
  const resolved = rows.filter((a) => a.resolved);
  return (
    <section className="mt-6 rounded border border-ap-hairline bg-ap-card p-4" aria-labelledby="meta-activity">
      <h2 id="meta-activity" className="text-[15px] font-semibold">Activity</h2>
      {q.isLoading ? <p className="mt-2 text-[13px] text-ap-muted">Loading…</p> : rows.length === 0 ? <p className="mt-2 text-[13px] text-ap-muted">No changes yet.</p> : (
        <TooltipProvider delayDuration={200}>
          <ul className="mt-2 divide-y divide-ap-hairline">{open.map((a) => <ActivityItem key={a.id} a={a} />)}</ul>
          {resolved.length > 0 && (
            <div className="mt-2 border-t border-ap-hairline pt-2">
              <button type="button" aria-expanded={showResolved} onClick={() => setShowResolved(!showResolved)} className="inline-flex items-center gap-1 text-[13px] text-ap-muted hover:text-ap-ink">
                <ChevronRight size={14} strokeWidth={1.7} className={showResolved ? "rotate-90 transition-transform" : "transition-transform"} />
                {resolved.length} resolved issue{resolved.length === 1 ? "" : "s"}
              </button>
              {showResolved && <ul className="mt-1 divide-y divide-ap-hairline opacity-80">{resolved.map((a) => <ActivityItem key={a.id} a={a} />)}</ul>}
            </div>
          )}
          {pages > 1 && (
            <div className="mt-3 flex items-center justify-between text-[13px] tabular-nums text-ap-muted">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</Button>
              <span>Page {page + 1} of {pages}</span>
              <Button variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Older</Button>
            </div>
          )}
        </TooltipProvider>
      )}
    </section>
  );
}

function ActivityItem({ a }: { a: MetaActivity }) {
  const target = <span className="text-ap-muted">{a.target}</span>;
  return (
    <li className="py-2 text-[13px]">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-medium">{a.who}</span>
        <span className="first-letter:uppercase">{a.action}</span>
        {a.metaId ? <Tip><TooltipTrigger asChild><span tabIndex={0} className="cursor-help">{target}</span></TooltipTrigger><TooltipContent className="tabular-nums">Meta ID {a.metaId}</TooltipContent></Tip> : target}
        {a.from != null && <span className="tabular-nums">{a.from} → {a.to}</span>}
        <span className={a.success ? "text-ap-muted" : a.resolved ? "text-ap-muted" : "text-destructive"}>{a.success ? "Done" : a.resolved ? "Failed, later fixed" : "Failed"}</span>
        <time className="ml-auto tabular-nums text-ap-muted" dateTime={a.at}>{new Date(a.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</time>
      </div>
      {a.error && <p className={`mt-0.5 ${a.resolved ? "text-ap-muted" : "text-destructive"}`}>{a.error}</p>}
    </li>
  );
}

function GoLiveButton({ adId, onDone }: { adId: string | null; onDone: () => void }) {
  const live = useServerFn(goLive);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <>
      <Button disabled={!adId} onClick={() => setOpen(true)}>Go live</Button>
      {done && <p role="status" className="mt-3 text-[14px] text-ap-ink">Your ad is live. Meta starts delivery after review.</p>}
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Make this ad live?</AlertDialogTitle>
            <AlertDialogDescription>Meta will start spending once it approves the ad.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy || !adId} onClick={async (e) => {
              e.preventDefault(); if (!adId) return; setBusy(true);
              const r = await live({ data: { workspaceId: getWorkspaceId(), adId } }).catch(() => ({ ok: false as const, error: "Couldn't reach Meta. Try again." }));
              setBusy(false);
              if (r.ok) { toast.success("Your ad is live. Meta starts delivery after review."); setDone(true); setOpen(false); onDone(); } else toast.error(r.error);
            }}>Go live</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
