import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminInvitationStats } from "@/lib/stillframe/admin-analytics.functions";

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const date = (value: string | null) => value ? new Date(value).toLocaleDateString() : "—";

export function InvitationEmailStats() {
  const get = useServerFn(adminInvitationStats);
  const report = useQuery({ queryKey: ["admin", "invitation-email-stats"], queryFn: () => get(), staleTime: 60000 });
  const [page, setPage] = useState(0);
  const data = report.data;
  const pages = Math.max(1, Math.ceil((data?.rows.length ?? 0) / 20));
  const currentPage = Math.min(page, pages - 1);
  return <section aria-label="Invitation emails" className="mb-8 border-b border-border pb-8">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Invitation emails</h2><p className="mt-1 text-xs text-secondary-text">All time{data && ` · Updated ${new Date(data.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}</p></div>
      <Button variant="outline" size="sm" disabled={report.isFetching} onClick={() => void report.refetch()}><RefreshCw className={`size-4 ${report.isFetching ? "animate-spin" : ""}`} strokeWidth={1.7} />Refresh invitations</Button>
    </div>
    {report.error ? <p role="alert" className="text-sm text-destructive">Couldn't load invitation email statistics.</p> : !data ? <p role="status" className="text-sm text-secondary-text">Loading invitation statistics…</p> : <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {([["Invitations sent", data.totals.sent], ["Total opens", data.totals.opens], ["Total clicks", data.totals.clicks], ["Open rate", percent(data.totals.openRate)]] as const).map(([label, value]) => <div key={label}><p className="text-[13px] text-secondary-text">{label}</p><p className="mt-1 text-[28px] font-bold tabular-nums">{typeof value === "number" ? value.toLocaleString() : value}</p></div>)}
      </div>
      <p className="mt-3 text-sm tabular-nums text-secondary-text">{data.totals.opened} invitations opened · {data.totals.clicked} clicked · {percent(data.totals.clickRate)} click rate</p>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[640px] text-left text-[13px]">
        <thead><tr className="border-b border-border text-secondary-text">{["Brand", "Sent", "Opens", "Clicks", "First opened", "First clicked"].map((label) => <th key={label} className="py-2 pr-4 font-medium">{label}</th>)}</tr></thead>
        <tbody>{data.rows.slice(currentPage * 20, currentPage * 20 + 20).map((row) => <tr key={row.id} className="border-b border-border last:border-0">
          <td className="py-3 pr-4"><span className="font-medium">{row.brand}</span>{row.sent_to && <div className="mt-0.5 break-all text-xs text-secondary-text">{row.sent_to}</div>}</td>
          <td className="py-3 pr-4 tabular-nums">{date(row.sent_at)}</td><td className="py-3 pr-4 tabular-nums">{row.open_count ?? 0}</td><td className="py-3 pr-4 tabular-nums">{row.click_count ?? 0}</td>
          <td className="py-3 pr-4 tabular-nums">{date(row.opened_at)}</td><td className="py-3 pr-4 tabular-nums">{date(row.clicked_at)}</td>
        </tr>)}{!data.rows.length && <tr><td colSpan={6} className="py-6 text-secondary-text">No invitation emails have been sent yet.</td></tr>}</tbody>
      </table></div>
      {pages > 1 && <div className="mt-3 flex items-center justify-end gap-2"><span className="text-xs tabular-nums text-secondary-text">{currentPage + 1} / {pages}</span><Button variant="outline" size="icon" aria-label="Previous invitations" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="size-4" strokeWidth={1.7} /></Button><Button variant="outline" size="icon" aria-label="Next invitations" disabled={currentPage >= pages - 1} onClick={() => setPage(currentPage + 1)}><ChevronRight className="size-4" strokeWidth={1.7} /></Button></div>}
      <p className="mt-3 text-xs text-secondary-text">Opens may include automatic image loading. Follow-up opens and clicks are included with the original invitation.{data.totals.sent > 200 && " Latest 200 invitations shown; totals include all invitations."}</p>
    </>}
  </section>;
}