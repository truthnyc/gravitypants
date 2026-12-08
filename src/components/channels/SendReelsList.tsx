import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, Search, ShoppingBag, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { KlaviyoSend } from "@/components/export/KlaviyoSend";
import { listReels, type ReelRow } from "@/lib/reels/reels.functions";
import { getReelExports } from "@/lib/reels/reel-page.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import type { HomeFile } from "@/lib/stillframe/brand-home.functions";
import { formatLabel } from "@/lib/channels/labels";
import { ShopifyPicker } from "./ShopifyPicker";

export function SendReelsList({ shopify, klaviyo, meta }: { shopify: boolean; klaviyo: boolean; meta: boolean }) {
  const ws = getWorkspaceId(), list = useServerFn(listReels);
  const [q, setQ] = useState(""), [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const rows = useInfiniteQuery({ queryKey: ["channels-send-reels", ws, search], initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => list({ data: { workspaceId: ws, search: { q: search, status: "exported" }, cursor: pageParam, pageSize: 20 } }), getNextPageParam: (p) => p.next, staleTime: 30_000 });
  return <section className="pt-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-[20px] font-semibold">Send reels</h2><div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-secondary-text" strokeWidth={1.7} /><Input aria-label="Search reels" placeholder="Search reels" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" /></div></div>
    {!shopify && !klaviyo && !meta && <p className="mb-4 text-[13px] text-secondary-text">Connect a channel above to send reels.</p>}
    {rows.isPending ? <p className="text-[13px] text-secondary-text">Loading reels…</p> : rows.isError ? <div role="alert" className="text-[13px]"><p>Your reels couldn't load.</p><Button variant="outline" className="mt-2" onClick={() => void rows.refetch()}>Try again</Button></div> : !rows.data.pages.some((p) => p.rows.length) ? <p className="py-8 text-center text-[13px] text-secondary-text">{search ? "No matching reels." : "No exported reels yet."}</p> : <ul className="divide-y divide-border border-y border-border">{rows.data.pages.flatMap((p) => p.rows).map((r) => <SendRow key={r.id} reel={r} shopify={shopify} klaviyo={klaviyo} meta={meta} />)}</ul>}
    {rows.hasNextPage && <div className="mt-5 flex justify-center"><Button variant="outline" disabled={rows.isFetchingNextPage} onClick={() => void rows.fetchNextPage()}>{rows.isFetchingNextPage ? "Loading…" : "Load more"}</Button></div>}
  </section>;
}
function SendRow({ reel: r, shopify, klaviyo, meta }: { reel: ReelRow; shopify: boolean; klaviyo: boolean; meta: boolean }) {
  const [channel, setChannel] = useState<"shopify" | "klaviyo" | null>(null), [target, setTarget] = useState<HomeFile | null>(null);
  const getFiles = useServerFn(getReelExports), ws = getWorkspaceId();
  const files = useQuery({ queryKey: ["channel-export-files", ws, r.id], queryFn: () => getFiles({ data: { workspaceId: ws, id: r.id } }), enabled: !!channel, staleTime: 60_000 });
  const available = (files.data ?? []).filter((f) => channel === "klaviyo" ? f.kind === "gif" : f.kind === "gif" || f.kind === "mp4");
  return <li className="flex flex-wrap items-center gap-3 py-4 sm:gap-4">
    <Link to="/app/reel/$key" params={{ key: `own:${r.id}` }} className="flex min-w-0 flex-1 items-center gap-3">
      <span className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-control-fill">{r.thumb ? <img src={r.thumb} alt="" loading="lazy" decoding="async" className="size-full object-cover" /> : <Film className="size-5 text-secondary-text/50" strokeWidth={1.7} />}</span>
      <span className="min-w-0"><span className="block truncate text-[14px] font-semibold hover:underline">{r.name}</span><span className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[12px] text-secondary-text tabular-nums">{r.formats.map((f) => <span key={f}>{formatLabel(f)}</span>)}</span></span>
    </Link>
    <div className="flex flex-wrap gap-1">
      {shopify && <Button variant="outline" size="sm" onClick={() => setChannel("shopify")}><ShoppingBag className="size-4" strokeWidth={1.7} />Shopify</Button>}
      {klaviyo && <Button variant="outline" size="sm" onClick={() => setChannel("klaviyo")}><Mail className="size-4" strokeWidth={1.7} />Klaviyo</Button>}
      {meta && <Button variant="outline" size="sm" asChild><Link to="/app/reel/$key" params={{ key: `own:${r.id}` }} hash="publish-to-meta">Publish to Meta</Link></Button>}
    </div>
    <Dialog open={!!channel} onOpenChange={(o) => !o && setChannel(null)}><DialogContent className="sm:max-w-[440px]"><DialogHeader><DialogTitle>{channel === "shopify" ? "Send to Shopify" : "Send to Klaviyo"}</DialogTitle><DialogDescription>{r.name}</DialogDescription></DialogHeader>
      {files.isPending ? <p className="text-[13px]">Loading exported sizes…</p> : files.isError ? <><p role="alert" className="text-[13px]">Couldn't load the exported files.</p><Button onClick={() => void files.refetch()}>Try again</Button></> : !available.length ? <><p className="text-[13px] text-secondary-text">{channel === "klaviyo" ? "Export a GIF to send this reel to Klaviyo." : "These exports have expired. Export the reel again."}</p><Button asChild><Link to="/app/ad/$id/export" params={{ id: r.id }}>Export reel</Link></Button></> : <ul className="max-h-72 divide-y divide-border overflow-y-auto">{available.map((f) => <li key={f.path} className="flex items-center justify-between gap-3 py-2"><span className="text-[13px] tabular-nums">{formatLabel(f.ratio)} · {f.kind.toUpperCase()}</span>{channel === "shopify" ? <Button size="sm" variant="outline" onClick={() => { setChannel(null); setTarget({ name: f.name, kind: f.kind === "gif" ? "gif" : "mp4", source: { type: "export", projectId: r.id, stamp: f.stamp } }); }}>Choose products</Button> : <KlaviyoSend projectId={r.id} stamp={f.stamp} name={f.name} connected />}</li>)}</ul>}
    </DialogContent></Dialog>
    {target && <ShopifyPicker file={target} onClose={() => setTarget(null)} />}
  </li>;
}
