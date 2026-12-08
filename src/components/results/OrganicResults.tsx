import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { getBrandStats } from "@/lib/directory/brand-stats.functions";
import { rangeDates } from "@/lib/meta/reporting";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";
import { BigKpi, RangePicker, ReelLinkCell, SyncLine, syncedText, type RangeValue } from "./ResultsBits";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const change = (a: number, b: number) => (b === 0 ? (a > 0 ? "New this period" : undefined) : `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)}% vs previous period`);

/** Organic results: views, saves and website clicks from Aimanté and product pages. */
export function OrganicResults({ value, onRange }: { value: RangeValue; onRange: (v: RangeValue) => void }) {
  const { canUse, isLoading } = usePlanAccess();
  const allowed = canUse("brand_stats");
  const today = new Date().toISOString().slice(0, 10);
  const d = rangeDates(value.range, today, value.from, value.to);
  const days = Math.round((Date.parse(d.until) - Date.parse(d.since)) / 86_400_000) + 1;
  const [brandId, setBrandId] = useState<string | null>(null);
  const fetchStats = useServerFn(getBrandStats);
  const q = useQuery({
    queryKey: ["brand-stats", getWorkspaceId(), d.since, d.until, brandId],
    enabled: !isLoading && allowed,
    queryFn: () => fetchStats({ data: { workspaceId: getWorkspaceId(), days, since: d.since, until: d.until, brandId } }),
  });
  const s = q.data && q.data.allowed ? q.data : null;
  const empty = !!s && (s.brands.length === 0 || s.totals.views === 0);

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <RangePicker value={value} max={today} onChange={onRange} />
        {s && s.brands.length > 1 && (
          <select aria-label="Brand" value={brandId ?? ""} onChange={(e) => setBrandId(e.target.value || null)} className="h-9 rounded-lg border border-ap-hairline bg-ap-card px-3 text-[14px]">
            <option value="">All brands</option>
            {s.brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>

      {!isLoading && !allowed && (
        <section className="mt-10 rounded border border-ap-hairline bg-ap-card p-8 text-center">
          <h2 className="text-[20px] font-semibold">Organic results come with Business and Team</h2>
          <p className="mx-auto mt-2 max-w-[460px] text-[15px] text-ap-muted">See views, saves and website clicks for every reel on Aimanté and your product pages.</p>
          <Button className="mt-5" onClick={() => openUpgrade("brand_stats")}>Upgrade</Button>
        </section>
      )}
      {allowed && (
        <SyncLine text={q.isFetching && !s ? "Loading…" : syncedText(q.dataUpdatedAt || null)} onRefresh={() => void q.refetch()} busy={q.isFetching} />
      )}
      {allowed && q.isLoading && <p className="mt-10 text-[15px] text-ap-muted">Loading your results…</p>}
      {allowed && q.isError && <p className="mt-10 text-[15px] text-ap-muted">Results couldn't load. Try again in a moment.</p>}

      {s && (empty ? (
        <p className="mt-6 rounded border border-ap-hairline bg-ap-card p-8 text-center text-[15px] text-ap-muted">No views yet in this period. Share a reel on Aimanté or your product pages to start seeing results.</p>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <BigKpi label="Views" value={s.totals.views.toLocaleString()} note={change(s.totals.views, s.previous.views)} />
            <BigKpi label="Website clicks" value={s.totals.clicks.toLocaleString()} note={change(s.totals.clicks, s.previous.clicks)} />
            <BigKpi label="Click rate" value={pct(s.totals.views ? s.totals.clicks / s.totals.views : 0)} />
            <BigKpi label="Saves" value={s.totals.saves.toLocaleString()} note={change(s.totals.saves, s.previous.saves)} />
          </div>
          <section className="mt-6 rounded border border-ap-hairline bg-ap-card p-4">
            <h2 className="mb-2 text-[15px] font-semibold">Daily views</h2>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={s.days}>
                  <XAxis dataKey="day" tickFormatter={(x: string) => x.slice(5)} fontSize={12} stroke="var(--ap-muted)" />
                  <YAxis allowDecimals={false} fontSize={12} width={32} stroke="var(--ap-muted)" />
                  <Tooltip />
                  <Line type="monotone" dataKey="views" name="Views" stroke="var(--chart-1)" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="saves" name="Saves" stroke="var(--chart-2)" dot={false} strokeWidth={2} />
                  <Line type="monotone" dataKey="clicks" name="Website clicks" stroke="var(--chart-3)" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
          <section className="mt-6 overflow-x-auto rounded border border-ap-hairline bg-ap-card">
            <table className="w-full min-w-[560px] text-[13px] tabular-nums">
              <thead className="text-left text-ap-muted">
                <tr className="border-b border-ap-hairline">
                  <th className="px-3 py-2 font-medium">Reel</th>
                  {["Views", "Saves", "Website clicks", "Click rate"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {s.reelTable.map((r) => (
                  <tr key={r.id} className="border-b border-ap-hairline last:border-0">
                    <td className="max-w-[360px] px-3 py-2"><ReelLinkCell reelKey={r.key} title={r.name} thumb={r.poster} /></td>
                    <td className="px-3 py-2 text-right">{r.views}</td><td className="px-3 py-2 text-right">{r.saves}</td><td className="px-3 py-2 text-right">{r.clicks}</td><td className="px-3 py-2 text-right">{pct(r.rate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      ))}
    </>
  );
}
