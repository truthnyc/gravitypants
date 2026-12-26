// Reel page for the workspace's own reels: header and poster first (from the Reels card cache, then one small summary read),
// actions in a bar, and six tabs that each load their own data only when opened.
import { MetaMark } from "@/components/channels/ChannelRow";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Download, MoreHorizontal, Pencil, Play, X } from "lucide-react";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { StatusBadge } from "@/components/app-ui/StatusBadge";
import { MetaStatusBadge } from "@/components/meta/StatusBadge";
import { PublishToMeta, Previews, PUBLISH_TO_META_EVENT } from "@/components/meta/PublishToMeta";
import { MetaActions } from "@/components/meta/MetaActions";
import { PlaceholderWarning } from "@/components/reel/PlaceholderWarning";
import { SendToChannels } from "@/components/reel/SendToChannels";
import { GoogleAdsAssets } from "@/components/channels/GoogleAdsSend";
import { GoogleAdsAds } from "@/components/channels/GoogleAdsAdRow";
import { CampaignMonitorDrafts } from "@/components/channels/CampaignMonitorDraft";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { syncedText } from "@/components/results/ResultsBits";
import { listReels, bulkReels, type ReelRow } from "@/lib/reels/reels.functions";
import { getReelChannels, getReelConnections, getReelExports, getReelFrames, getReelResults, getReelSummary, signReelDownload, signReelPlayback, updateReelInfo, type ReelSummary } from "@/lib/reels/reel-page.functions";
import { RATIOS, TABS, bytes, downloadChoices, neighbours, tabOr, type TabId } from "@/lib/reels/reel-page";
import { formatSeconds } from "@/lib/reels/query";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";
import { Button } from "@/components/ui/button";
import { useProject, useDuplicateProject } from "@/lib/stillframe/data";
import { SaveTemplateDialog } from "@/components/templates/TemplateDialogs";
import { guard } from "@/lib/stillframe/plan";
import { refreshMetaReport } from "@/lib/meta/reporting.functions";

/** Asks Meta for the latest ads (so ones deleted in Ads Manager drop off), then reloads this page's data. */
function MetaRefresh({ onDone }: { onDone: () => void }) {
  const refresh = useServerFn(refreshMetaReport);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await refresh({ data: { workspaceId: getWorkspaceId() } });
      // Everyone can reload what is saved; only owners/admins can also ask Meta for a fresh update.
      onDone();
      if (!r.ok) { setBusy(false); return; }
      toast.success("Checking Meta for changes…");
      // The update runs in the background; reload a few times while it finishes.
      for (const ms of [20_000, 45_000, 75_000]) setTimeout(onDone, ms);
      setTimeout(() => setBusy(false), 75_000);
    } catch { onDone(); setBusy(false); }
  };
  return <button type="button" className="text-link disabled:opacity-50" disabled={busy} onClick={() => void run()}>{busy ? "Refreshing…" : "Refresh"}</button>;
}

const TAB_KEY = "gp:reel-tab";
const RATIO_CSS: Record<string, string> = { "1:1": "1 / 1", "4:5": "4 / 5", "5:4": "5 / 4", "9:16": "9 / 16", "16:9": "16 / 9" };
const money = (n: number) => n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const day = (iso: string | null) => iso ? new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";

export const summaryKey = (ws: string, id: string) => ["reel-summary", ws, id] as const;

/** Card row from the Reels list cache, so the header can paint before the summary arrives. */
function useCardRow(ws: string, id: string): ReelRow | null {
  const qc = useQueryClient();
  return useMemo(() => {
    for (const [, d] of qc.getQueriesData<InfiniteData<{ rows: ReelRow[] }>>({ queryKey: ["reels", ws] })) {
      const r = d?.pages.flatMap((p) => p.rows).find((x) => x.id === id);
      if (r) return r;
    }
    return null;
  }, [qc, ws, id]);
}

export function OwnReelPage({ id }: { id: string }) {
  const access = usePlanAccess();
  const ws = getWorkspaceId();
  const search = useSearch({ from: "/_authenticated/app/reel/$key" });
  const navigate = useNavigate({ from: "/app/reel/$key" });
  const card = useCardRow(ws, id);
  const load = useServerFn(getReelSummary);
  const q = useQuery({ queryKey: summaryKey(ws, id), queryFn: () => load({ data: { workspaceId: ws, id } }), staleTime: 60_000 });
  const conn = useServerFn(getReelConnections);
  const connections = useQuery({ queryKey: ["reel-connections", ws], queryFn: () => conn({ data: { workspaceId: ws } }), staleTime: 5 * 60_000 });
  const s = q.data;

  // Tab: URL first, otherwise this person's last tab.
  const [lastTab, setLastTab] = useState<TabId>("overview");
  useEffect(() => { setLastTab(tabOr(localStorage.getItem(TAB_KEY))); }, []);
  const tab = search.tab ? tabOr(search.tab) : lastTab;
  const pickTab = (t: TabId) => { localStorage.setItem(TAB_KEY, t); setLastTab(t); void navigate({ search: (p) => ({ ...p, tab: t }), replace: true, resetScroll: false }); };

  const nav = useNeighbours(ws, id, search.list);
  const go = (to: string | null) => to && void navigate({ to: "/app/reel/$key", params: { key: `own:${to}` }, search: (p) => ({ ...p }) });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.defaultPrevented || t?.closest('[role="dialog"], [role="listbox"]')) return;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName))) return;
      if (e.key === "ArrowLeft") go(nav.prev); else if (e.key === "ArrowRight") go(nav.next);
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }); // re-binds with current neighbours

  if (q.isSuccess && !s) return <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-10"><p className="text-[15px]">This reel doesn't belong to this brand.</p><BackLink /></main>;
  if (q.isError && !card) return <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-10" role="alert"><p className="text-[15px]">This reel couldn't load. <button type="button" className="text-link" onClick={() => void q.refetch()}>Try again</button></p><BackLink /></main>;

  const name = s?.name ?? card?.name ?? "";
  const refresh = () => void q.refetch();
  return (
    <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-6 sm:px-6">
      <div className="flex items-center justify-between gap-2">
        <BackLink list={search.list} />
        <div className="flex items-center gap-1">
          {nav.index >= 0 && nav.total != null && <span className="text-[13px] tabular-nums text-secondary-text">{nav.index + 1} of {nav.total}</span>}
          <button type="button" aria-label="Previous reel" disabled={!nav.prev} onClick={() => go(nav.prev)} className="flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-30 hover:bg-ap-panel"><ChevronLeft size={18} strokeWidth={1.7} /></button>
          <button type="button" aria-label="Next reel" disabled={!nav.next} onClick={() => go(nav.next)} className="flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-30 hover:bg-ap-panel"><ChevronRight size={18} strokeWidth={1.7} /></button>
        </div>
      </div>

      <header className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          {name ? <TitleEditor key={id} ws={ws} id={id} name={name} onSaved={refresh} /> : <div className="h-9 w-64 animate-pulse rounded-sm bg-ap-panel" />}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {(s ?? card) && <Badges archived={(s ?? card)!.archived} exported={(s ?? card)!.exported} aimante={s ? s.onAimante : card!.onAimante} meta={s ? s.metaStatus : card!.metaStatus} />}
            {s && <ChipsEditor ws={ws} s={s} onSaved={refresh} />}
          </div>
        </div>
        {s && <ActionBar ws={ws} s={s} connections={connections.data} onChange={refresh} />}
      </header>
      {s && <PlaceholderWarning photos={s.placeholders} editId={id} />}

      <div className="mt-6 grid gap-8 md:grid-cols-[minmax(0,340px)_1fr]">
        <Player ws={ws} id={id} poster={s?.poster ?? card?.thumb ?? null} primary={s?.primaryFormat ?? "4:5"} previewPath={s?.previewPath ?? card?.previewPath ?? null} />
        <section className="min-w-0">
          <nav role="tablist" aria-label="Reel sections" className="flex gap-1 overflow-x-auto border-b border-border">
            {TABS.map((t) => (
              <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => pickTab(t.id)} className="-mb-px whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-[14px] font-medium text-secondary-text aria-selected:border-ap-blue aria-selected:text-foreground">{t.label}</button>
            ))}
          </nav>
          <div className="pt-4" role="tabpanel">
            {!s ? <div className="h-32 animate-pulse rounded-sm bg-ap-panel" />
              : tab === "overview" ? <Overview ws={ws} id={id} s={s} connections={connections.data} onChange={refresh} />
              : tab === "exports" ? <ExportsTab ws={ws} id={id} />
              : !access.canUse("channels") ? <div className="space-y-3"><p className="text-[14px] text-secondary-text">Channel sending, Meta ads and Results are part of Team.</p><Button onClick={() => openUpgrade("channels")}>Upgrade to Team</Button></div>
              : tab === "channels" ? <ChannelsTab ws={ws} id={id} name={name} />
              : tab === "meta" ? <MetaTab s={s} connections={connections.data} onChange={refresh} />
              : <ResultsTab ws={ws} id={id} />}
          </div>
        </section>
      </div>
      {s && <div id="publish-to-meta" className="scroll-mt-20"><PublishToMeta reelKey={`own:${s.id}`} title={s.name} hasVideo={s.exported} /></div>}
    </main>
  );
}

function BackLink({ list }: { list?: string }) {
  return <Link to="/app/reels" search={(list ? JSON.parse(list) : {}) as never} className="inline-flex items-center gap-1 text-[13px] text-ap-blue hover:underline"><ArrowLeft size={14} strokeWidth={1.7} /> Reels</Link>;
}

/** Prev/next through the same list query (filters and sort) the person came from; loads further pages as needed. */
function useNeighbours(ws: string, id: string, list: string) {
  const filterKey = useMemo(() => { try { return list ? (JSON.parse(list) as Record<string, string>) : null; } catch { return null; } }, [list]);
  const fn = useServerFn(listReels);
  const q = useInfiniteQuery({
    queryKey: ["reels", ws, filterKey ?? {}],
    enabled: !!filterKey,
    queryFn: ({ pageParam }) => fn({ data: { workspaceId: ws, search: filterKey ?? {}, cursor: pageParam } }),
    initialPageParam: null as string | null,
    getNextPageParam: (l) => l.next,
    staleTime: 30_000,
  });
  const ids = useMemo(() => q.data?.pages.flatMap((p) => p.rows.map((r) => r.id)) ?? [], [q.data]);
  const n = neighbours(ids, id);
  const pages = q.data?.pages.length ?? 0;
  useEffect(() => {
    if (!filterKey || !q.hasNextPage || q.isFetchingNextPage || pages > 30) return;
    if (n.index < 0 || n.next === null) void q.fetchNextPage();
  }, [filterKey, q.hasNextPage, q.isFetchingNextPage, n.index, n.next, pages]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...n, total: q.data?.pages[0]?.total ?? null };
}

function Badges({ archived, exported, aimante, meta }: { archived: boolean; exported: boolean; aimante: boolean; meta: string | null }) {
  return <>
    {archived ? <StatusBadge label="Archived" /> : exported ? <StatusBadge label="Exported" /> : <StatusBadge label="Draft" />}
    {aimante && <StatusBadge label="On Aimanté" />}
    {meta && <MetaStatusBadge status={meta} />}
  </>;
}

function TitleEditor({ ws, id, name, onSaved }: { ws: string; id: string; name: string; onSaved: () => void }) {
  const save = useServerFn(updateReelInfo);
  const [value, setValue] = useState(name);
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (!editing) setValue(name); }, [name, editing]);
  const commit = () => {
    setEditing(false);
    const v = value.trim();
    if (!v || v === name) { setValue(name); return; }
    void save({ data: { workspaceId: ws, id, name: v } }).then(onSaved).catch((e: Error) => { toast.error(e.message); setValue(name); });
  };
  return editing
    ? <input autoFocus aria-label="Reel title" value={value} maxLength={120} onChange={(e) => setValue(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") { setValue(name); setEditing(false); } }} className="w-full rounded-sm border border-border bg-card px-2 py-1 text-[26px] font-semibold tracking-tight" />
    : <h1 className="group flex items-center gap-2 text-[28px] font-semibold tracking-tight"><button type="button" onClick={() => setEditing(true)} className="truncate text-left" aria-label={`Rename ${value}`}>{value}</button><Pencil size={16} strokeWidth={1.7} className="shrink-0 text-secondary-text opacity-0 group-hover:opacity-100" aria-hidden /></h1>;
}

function ChipsEditor({ ws, s, onSaved }: { ws: string; s: ReelSummary; onSaved: () => void }) {
  const save = useServerFn(updateReelInfo);
  const bulk = useServerFn(bulkReels);
  const qc = useQueryClient();
  const [tag, setTag] = useState("");
  const setTags = (tags: string[]) => void save({ data: { workspaceId: ws, id: s.id, tags } }).then(onSaved).catch((e: Error) => toast.error(e.message));
  const toggleCollection = (c: { id: string; member: boolean }) => void bulk({ data: { workspaceId: ws, ids: [s.id], action: c.member ? "uncollect" : "collect", collectionId: c.id } })
    .then(() => { onSaved(); void qc.invalidateQueries({ queryKey: ["reel-collections", ws] }); }).catch((e: Error) => toast.error(e.message));
  return <>
    {s.tags.map((t) => <span key={t} className="inline-flex h-7 items-center gap-1 rounded-lg bg-ap-panel px-2 text-[12px]">#{t}<button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(s.tags.filter((x) => x !== t))}><X size={12} strokeWidth={1.7} /></button></span>)}
    {s.collections.filter((c) => c.member).map((c) => <span key={c.id} className="inline-flex h-7 items-center gap-1 rounded-lg border border-border px-2 text-[12px]">{c.name}<button type="button" aria-label={`Remove from ${c.name}`} onClick={() => toggleCollection(c)}><X size={12} strokeWidth={1.7} /></button></span>)}
    <form onSubmit={(e) => { e.preventDefault(); const t = tag.trim().toLowerCase(); if (t) setTags([...s.tags, t]); setTag(""); }}>
      <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Add tag" aria-label="Add tag" className="h-7 w-24 rounded-sm border border-border bg-card px-2 text-[12px]" />
    </form>
    {s.collections.some((c) => !c.member) && (
      <DropdownMenu>
        <DropdownMenuTrigger className="h-7 rounded-lg px-2 text-[12px] text-link">+ Collection</DropdownMenuTrigger>
        <DropdownMenuContent>{s.collections.filter((c) => !c.member).map((c) => <DropdownMenuItem key={c.id} onSelect={() => toggleCollection(c)}>{c.name}</DropdownMenuItem>)}</DropdownMenuContent>
      </DropdownMenu>
    )}
  </>;
}

type Conn = { klaviyo: boolean; shopify: string | null; isOwner: boolean; canManage: boolean } | undefined;

function useExports(ws: string, id: string, enabled = true) {
  const fn = useServerFn(getReelExports);
  return useQuery({ queryKey: ["reel-exports", ws, id], queryFn: () => fn({ data: { workspaceId: ws, id } }), enabled, staleTime: 60_000 });
}

function useDownload(ws: string, id: string) {
  const sign = useServerFn(signReelDownload);
  return (path: string) => void sign({ data: { workspaceId: ws, id, path } }).then(({ url, name }) => { const a = document.createElement("a"); a.href = url; a.download = name; a.click(); }).catch((e: Error) => toast.error(e.message));
}

function ActionBar({ ws, s, connections, onChange }: { ws: string; s: ReelSummary; connections: Conn; onChange: () => void }) {
  const access = usePlanAccess();
  const [open, setOpen] = useState(false);
  const files = useExports(ws, s.id, open);
  const download = useDownload(ws, s.id);
  const bulk = useServerFn(bulkReels);
  const navigate = useNavigate();
  const choices = downloadChoices(files.data ?? []);
  const full = useProject(s.id);
  const duplicate = useDuplicateProject();
  const [templateOpen, setTemplateOpen] = useState(false);
  const btn = "inline-flex h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[14px] font-medium";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <DropdownMenu onOpenChange={setOpen}>
        <DropdownMenuTrigger className={btn}><Download size={16} strokeWidth={1.7} />Download<ChevronDown size={14} strokeWidth={1.7} /></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {files.isLoading ? <DropdownMenuItem disabled>Loading…</DropdownMenuItem>
            : choices.length ? choices.map((c) => <DropdownMenuItem key={c.ratio} onSelect={() => download(c.path)}><span className="tabular-nums">{c.ratio}</span><span className="ml-2 text-secondary-text">MP4</span></DropdownMenuItem>)
            : <DropdownMenuItem onSelect={() => void navigate({ to: "/app/ad/$id/export", params: { id: s.id } })}>No video yet — export it</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <SendToChannels reel={{ kind: "own", id: s.id, name: s.name }} />
      <Button variant="outline" className="h-10" data-cta="reel-publish-meta" onClick={() => { if (!access.canUse("channels")) openUpgrade("channels"); else window.dispatchEvent(new Event(PUBLISH_TO_META_EVENT)); }}><MetaMark className="w-4 shrink-0" />Publish to Meta</Button>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="More actions" className="flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ap-panel"><MoreHorizontal size={18} strokeWidth={1.7} /></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => void navigate({ to: "/app/ad/$id/edit", params: { id: s.id } })}>Open in editor</DropdownMenuItem>
          <DropdownMenuItem disabled={!full.data || duplicate.isPending} onSelect={() => { if (!full.data) return; void duplicate.mutateAsync(full.data).then((id) => { toast.success(`Copied "${s.name}"`); void navigate({ to: "/app/reel/$key", params: { key: `own:${id}` } }); }).catch((e: Error) => toast.error(e.message)); }}>Duplicate</DropdownMenuItem>
          <DropdownMenuItem disabled={!full.data} onSelect={() => guard(access.canUse("templates"), "templates", () => setTemplateOpen(true))}>Create a template from this reel…</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void bulk({ data: { workspaceId: ws, ids: [s.id], action: s.archived ? "unarchive" : "archive" } }).then(() => { toast.success(s.archived ? "Reel restored" : "Reel archived"); onChange(); })}>{s.archived ? "Unarchive" : "Archive"}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {full.data && <SaveTemplateDialog project={full.data} open={templateOpen} onOpenChange={setTemplateOpen} />}
    </div>
  );
}

function Player({ ws, id, poster, primary, previewPath }: { ws: string; id: string; poster: string | null; primary: string; previewPath: string | null }) {
  const [ratio, setRatio] = useState<string>(primary);
  useEffect(() => setRatio(primary), [primary, id]);
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const files = useExports(ws, id, !!src || loading);
  const play = useServerFn(signReelPlayback);
  const choices = downloadChoices(files.data ?? []);
  useEffect(() => { setSrc(null); }, [id]);
  const start = async (want: string) => {
    setLoading(true);
    try {
      let path = choices.find((c) => c.ratio === want)?.path ?? null;
      if (!path && previewPath && want === "4:5") path = previewPath;
      if (!path) {
        const list = files.data ?? [];
        path = downloadChoices(list).find((c) => c.ratio === want)?.path ?? downloadChoices(list)[0]?.path ?? previewPath;
      }
      if (!path) { toast("No video yet. Export this reel as an MP4 to watch it here."); return; }
      const { url } = await play({ data: { workspaceId: ws, id, path } });
      setSrc(url);
    } finally { setLoading(false); }
  };
  // Changing size while playing swaps to that size's file.
  useEffect(() => { if (src) void start(ratio); }, [ratio]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <div className="relative overflow-hidden rounded-sm bg-ap-panel" style={{ aspectRatio: RATIO_CSS[ratio] ?? "4 / 5" }}>
        {src ? <video key={src} src={src} poster={poster ?? undefined} controls autoPlay playsInline preload="none" className="h-full w-full object-contain" />
          : <>
            {poster && <img src={poster} alt="" fetchPriority="high" decoding="async" className="h-full w-full object-cover" />}
            <button type="button" onClick={() => void start(ratio)} aria-label="Play reel" className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-card/90 shadow-card">{loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-ap-blue border-t-transparent" /> : <Play size={22} strokeWidth={1.7} className="ml-0.5" />}</span>
            </button>
          </>}
      </div>
      <div className="mt-3 flex rounded-lg border border-border p-0.5" role="group" aria-label="Size">
        {RATIOS.map((r) => <button key={r} type="button" aria-pressed={ratio === r} onClick={() => setRatio(r)} className="h-8 flex-1 rounded-lg text-[13px] tabular-nums aria-pressed:bg-ap-panel aria-pressed:font-medium">{r}</button>)}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-sm bg-card p-3 shadow-card"><p className="text-[12px] text-secondary-text">{label}</p><p className="mt-1 text-[20px] font-semibold tabular-nums">{value}</p></div>;
}

function Overview({ ws, id, s, connections, onChange }: { ws: string; id: string; s: ReelSummary; connections: Conn; onChange: () => void }) {
  const access = usePlanAccess();
  const [preview, setPreview] = useState<string | null>(null);
  const ad = s.ads[0];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {access.canUse("channels") && <Stat label="Views, last 7 days" value={s.views7d.toLocaleString()} />}
        <Stat label="Length" value={s.durationSec ? formatSeconds(s.durationSec) : "—"} />
        {access.canUse("channels") && <Stat label="ROAS, 28 days" value={s.roas28d == null ? "—" : `${s.roas28d.toFixed(2)}×`} />}
      </div>
      <PhotoStrip ws={ws} id={id} />
      <div>
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">Sent to</h2>
        <p className="mt-1 text-[15px]">{[...s.channels.map((c) => c === "meta" ? "Meta" : c === "shopify" ? "Shopify" : c === "klaviyo" ? "Klaviyo" : c === "google_ads" ? "Google Ads" : c), ...(s.onAimante ? ["Aimanté"] : [])].join(", ") || "Not sent anywhere yet."}</p>
      </div>
      {access.canUse("channels") && <div>
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">Meta ad</h2>
        {ad ? <AdRow ad={ad} connections={connections} onChange={onChange} onPreview={setPreview} /> : <p className="mt-1 text-[15px] text-secondary-text">Not in a Meta ad yet.</p>}
        {s.ads.length > 0 && <p className="mt-2 text-[12px] text-secondary-text tabular-nums">{syncedText(s.lastSynced)} <MetaRefresh onDone={onChange} /></p>}
      </div>}
      <PreviewSheet creativeId={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

function AdRow({ ad, connections, onChange, onPreview }: { ad: ReelSummary["ads"][number]; connections: Conn; onChange: () => void; onPreview: (id: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-3 rounded-sm bg-card px-3 py-2 shadow-card">
      <p className="min-w-0 flex-1 truncate text-[14px] font-medium">{ad.name}</p>
      <MetaStatusBadge status={ad.status} />
      <span className="text-[13px] tabular-nums text-secondary-text">{ad.dailyBudgetCents != null ? `${money(ad.dailyBudgetCents / 100)}/day` : "Budget on campaign"}</span>
      <span className="text-[13px] tabular-nums">{money(ad.spend)} spent</span>
      <MetaActions inline level="ad" id={ad.id} name={ad.name} status={ad.status} isOwner={!!connections?.isOwner} canManage={!!connections?.canManage} onChange={onChange} />
      {ad.creativeId && <button type="button" className="text-[13px] text-link" onClick={() => onPreview(ad.creativeId!)}>View ad</button>}
    </div>
  );
}

function PreviewSheet({ creativeId, onClose }: { creativeId: string | null; onClose: () => void }) {
  return (
    <Sheet open={!!creativeId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-[520px]">
        <SheetHeader><SheetTitle>Ad previews</SheetTitle></SheetHeader>
        {creativeId && <Previews creativeId={creativeId} />}
      </SheetContent>
    </Sheet>
  );
}

function PhotoStrip({ ws, id }: { ws: string; id: string }) {
  const fn = useServerFn(getReelFrames);
  const q = useQuery({ queryKey: ["reel-frames", ws, id], queryFn: () => fn({ data: { workspaceId: ws, id } }) });
  const rows = q.data ?? [];
  const custom = rows.filter((f) => f.custom).length;
  const total = Math.round(rows.reduce((n, f) => n + f.seconds, 0) * 10) / 10;
  return (
    <div>
      <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">Photos</h2>
      {q.isLoading ? <div className="mt-2 h-[50px] animate-pulse rounded-sm bg-ap-panel" /> : (
        <>
          <div className="mt-1 flex items-center justify-between gap-3">
            <p className="text-[14px] tabular-nums">{rows.length} photo{rows.length === 1 ? "" : "s"} · {total} sec{custom > 0 ? ` · ${custom} with custom movement` : ""}</p>
            <Link to="/app/ad/$id/edit" params={{ id }} className="shrink-0 text-[14px] font-medium text-link">Open in editor</Link>
          </div>
          {rows.length > 0 && (
            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
              {rows.map((f, i) => (
                <Link key={f.id} to="/app/ad/$id/edit" params={{ id }} title={f.movement} aria-label={`Photo ${i + 1}, ${f.seconds}s, ${f.movement}. Open in editor`} className="shrink-0">
                  <div className={`h-[50px] w-10 overflow-hidden rounded-sm bg-ap-panel ${f.custom ? "ring-1 ring-ap-blue" : ""}`}>
                    {f.photoUrl && <img src={f.photoUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />}
                  </div>
                  <p className="mt-0.5 text-center text-[11px] tabular-nums text-secondary-text">{f.seconds}s</p>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ExportsTab({ ws, id }: { ws: string; id: string }) {
  const q = useExports(ws, id);
  const download = useDownload(ws, id);
  if (q.isLoading) return <div className="h-32 animate-pulse rounded-sm bg-ap-panel" />;
  const files = q.data ?? [];
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-secondary-text">Finished files are kept 30 days.</p>
        <Link to="/app/ad/$id/export" params={{ id }} className="text-[14px] font-medium text-link">Export again</Link>
      </div>
      {files.length === 0 ? <p className="mt-4 text-[15px] text-secondary-text">No saved exports in the last 30 days.</p> : (
        <ul className="mt-3 space-y-2">
          {files.map((f) => (
            <li key={f.path} className="flex flex-wrap items-center gap-3 rounded-sm bg-card px-3 py-2 shadow-card">
              <span className="w-12 text-[13px] font-medium tabular-nums">{f.ratio === "other" ? "Custom" : f.ratio}</span>
              <span className="text-[13px] uppercase text-secondary-text">{f.kind}</span>
              <span className="text-[13px] tabular-nums text-secondary-text">{f.width && f.height ? `${f.width}×${f.height}` : ""}</span>
              <span className="text-[13px] tabular-nums text-secondary-text">{f.bytes ? bytes(f.bytes) : ""}</span>
              <span className="flex-1 text-right text-[13px] tabular-nums text-secondary-text">{day(f.createdAt)}</span>
              <button type="button" onClick={() => download(f.path)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-[13px]"><Download size={14} strokeWidth={1.7} />Download</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ChannelsTab({ ws, id, name }: { ws: string; id: string; name: string }) {
  const fn = useServerFn(getReelChannels);
  const q = useQuery({ queryKey: ["reel-channels", ws, id], queryFn: () => fn({ data: { workspaceId: ws, id } }) });
  if (q.isLoading) return <div className="h-24 animate-pulse rounded-sm bg-ap-panel" />;
  const rows = q.data ?? [];
  const group = (c: string) => rows.filter((r) => r.channel === c);
  return (
    <div className="space-y-5">
      {(["shopify", "klaviyo"] as const).map((c) => (
        <div key={c}>
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">{c === "shopify" ? "Shopify product pages" : "Klaviyo sends"}</h2>
          {group(c).length === 0 ? <p className="mt-1 text-[14px] text-secondary-text">None yet.</p> : (
            <ul className="mt-2 space-y-1.5">{group(c).map((r) => <li key={r.id} className="flex justify-between gap-3 rounded-sm bg-card px-3 py-2 text-[14px] shadow-card"><span className="truncate">{r.target ?? r.fileName}</span><span className="tabular-nums text-secondary-text">{day(r.sentAt)}</span></li>)}</ul>
          )}
        </div>
      ))}
      <div>
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">Google Ads videos</h2>
        <GoogleAdsAssets ws={ws} id={id} />
      </div>
      <CampaignMonitorDrafts ws={ws} projectId={id} />
      <div>
        <h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">Google Ads ads</h2>
        <GoogleAdsAds ws={ws} id={id} reelName={name} />
      </div>
      <p className="text-[12px] text-secondary-text">Sends from before December 2026 aren't listed.</p>
    </div>
  );
}

function MetaTab({ s, connections, onChange }: { s: ReelSummary; connections: Conn; onChange: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  if (!s.ads.length) return <p className="text-[15px] text-secondary-text">No Meta ads use this reel yet. Use Publish to Meta to create one.</p>;
  return (
    <div>
      {s.ads.map((ad) => (
        <div key={ad.id}>
          <AdRow ad={ad} connections={connections} onChange={onChange} onPreview={setPreview} />
          {ad.adsetId && <div className="mt-1 flex justify-end"><MetaActions level="adset" id={ad.adsetId} name={`${ad.name} ad set`} status={null} isOwner={!!connections?.isOwner} canManage={!!connections?.canManage} onChange={onChange} /></div>}
        </div>
      ))}
      <p className="mt-3 text-[12px] tabular-nums text-secondary-text">{syncedText(s.lastSynced)} <MetaRefresh onDone={onChange} /></p>
      <PreviewSheet creativeId={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

function ResultsTab({ ws, id }: { ws: string; id: string }) {
  const fn = useServerFn(getReelResults);
  const q = useQuery({ queryKey: ["reel-results", ws, id], queryFn: () => fn({ data: { workspaceId: ws, id } }) });
  if (q.isLoading) return <div className="h-40 animate-pulse rounded-sm bg-ap-panel" />;
  const d = q.data;
  if (!d?.hasAds) return <p className="text-[15px] text-secondary-text">Results appear here once this reel is in a Meta ad.</p>;
  const sum = d.series.reduce((a, r) => ({ spend: a.spend + r.spend, value: a.value + r.value, clicks: a.clicks + r.clicks, impressions: a.impressions + r.impressions }), { spend: 0, value: 0, clicks: 0, impressions: 0 });
  const max = Math.max(1, ...d.series.map((r) => r.spend));
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Spend, 28 days" value={money(sum.spend)} />
        <Stat label="Purchase value" value={money(sum.value)} />
        <Stat label="ROAS" value={sum.spend ? `${(sum.value / sum.spend).toFixed(2)}×` : "—"} />
        <Stat label="CTR" value={sum.impressions ? `${((sum.clicks / sum.impressions) * 100).toFixed(2)}%` : "—"} />
      </div>
      {d.series.length ? (
        <div className="mt-5 flex h-36 items-end gap-1" aria-label="Daily spend, last 28 days" role="img">
          {d.series.map((r) => <div key={r.date} title={`${r.date}: ${money(r.spend)}`} className="flex-1 rounded-t-sm bg-ap-blue/70" style={{ height: `${Math.max(2, (r.spend / max) * 100)}%` }} />)}
        </div>
      ) : <p className="mt-4 text-[14px] text-secondary-text">No spend yet. Numbers appear the morning after your ad starts.</p>}
      <p className="mt-3 text-[12px] tabular-nums text-secondary-text">{syncedText(d.lastSynced)} <MetaRefresh onDone={() => void q.refetch()} /></p>
    </div>
  );
}
