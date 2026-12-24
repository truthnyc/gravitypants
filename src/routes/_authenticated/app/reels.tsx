import { createFileRoute, Link, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Archive, Check, ChevronDown, Download, FolderPlus, LayoutGrid, List, Plus, Search, Tag, Trash2, X, PanelLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { rememberSignupChoice } from "@/lib/stillframe/signup-choice";
import { PLANS } from "@/lib/stillframe/plans-config";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { getMediaUrl } from "@/lib/stillframe/media";
import { projectKeys, useSetTrashed } from "@/lib/stillframe/data";
import { useNewAdFromPhotos, DropZone, DropHint } from "@/components/stillframe/DropZone";
import { StatusBadge } from "@/components/app-ui/StatusBadge";
import { MetaStatusBadge } from "@/components/meta/StatusBadge";
import { ExportsPage } from "@/components/reels/ExportsList";
import { ReelPlaceholder } from "@/components/reels/ReelPlaceholder";
import { TrialUnlocked } from "@/components/reels/Onboarding";
import { ShopifyPicker } from "@/components/channels/ShopifyPicker";
import { useReelConnections } from "@/components/reel/SendToChannels";
import { getReelExports } from "@/lib/reels/reel-page.functions";
import { getBrandHome, type HomeFile, type HomeReel } from "@/lib/stillframe/brand-home.functions";
import { SOURCE_OPTIONS, pickBulkExport, sourceScope } from "@/lib/reels/bulk-send";
import { GoogleAdsBulkSend } from "@/components/channels/GoogleAdsBulkSend";
import { FromLink } from "@/components/editor/FromLink";
import { CHANNEL_OPTIONS, DATE_OPTIONS, FORMAT_OPTIONS, SORT_OPTIONS, STATUS_OPTIONS, approxTotal, formatSeconds, reelsSearchSchema, joinList, splitList, toggleIn, type ReelsSearch } from "@/lib/reels/query";
import { getReelSummary } from "@/lib/reels/reel-page.functions";
import { summaryKey } from "@/components/reel/OwnReelPage";
import { bulkReels, listCollections, listReels, reelDownloads, saveCollection, saveView, type ReelRow } from "@/lib/reels/reels.functions";

export const Route = createFileRoute("/_authenticated/app/reels")({
  validateSearch: zodValidator(reelsSearchSchema),
  search: { middlewares: [stripSearchParams({ tab: "all", q: "", status: "", format: "", channel: "", tags: "", date: "", from: "", to: "", sort: "newest", view: "", collection: "", archived: "", source: "" }) as never] },
  head: () => ({
    meta: [
      { title: "Reels — Gravity Pants" },
      { name: "description", content: "Find, filter and organise every reel in your workspace, from drafts to live Meta ads." },
      { property: "og:title", content: "Reels — Gravity Pants" },
      { property: "og:description", content: "Every reel in your workspace, searchable and organised into collections." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReelsPage,
});

const VIEW_KEY = "gp:reels-view";
const FILTER_KEYS = ["q", "status", "format", "channel", "tags", "date", "from", "to", "sort", "archived", "collection", "source"] as const;
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

function ReelsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/app/reels" });
  const set = (patch: Partial<ReelsSearch>) => void navigate({ search: (p) => ({ ...p, ...patch }), replace: true, resetScroll: false });
  const ws = getWorkspaceId();
  const qc = useQueryClient();
  useWelcome(search);
  const [welcome, setWelcome] = useState(false);
  useEffect(() => { if (search.welcome === "1" || sessionStorage.getItem("gravity-pants:welcome") === "1") { setWelcome(true); sessionStorage.removeItem("gravity-pants:welcome"); } }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // View: URL wins, otherwise this person's last choice.
  const [savedView, setSavedView] = useState("grid");
  useEffect(() => { setSavedView(localStorage.getItem(VIEW_KEY) === "list" ? "list" : "grid"); }, []);
  const view = search.view === "list" || search.view === "grid" ? search.view : savedView;
  const setView = (v: string) => { localStorage.setItem(VIEW_KEY, v); setSavedView(v); set({ view: v }); };

  // Debounced search box.
  const [text, setText] = useState(search.q);
  useEffect(() => setText(search.q), [search.q]);
  useEffect(() => { if (text === search.q) return; const t = window.setTimeout(() => set({ q: text }), 250); return () => window.clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const filterKey = Object.fromEntries(FILTER_KEYS.map((k) => [k, search[k]]));
  const scope = sourceScope(splitList(search.source).filter((x) => SOURCE_OPTIONS.some((o) => o.id === x)));
  const listSearch = scope.ownOnAimanteOnly ? { ...filterKey, status: joinList([...splitList(search.status), "aimante"]) } : filterKey;
  const list = useServerFn(listReels);
  const reels = useInfiniteQuery({
    queryKey: ["reels", ws, listSearch],
    enabled: scope.own,
    queryFn: ({ pageParam }) => list({ data: { workspaceId: ws, search: listSearch, cursor: pageParam } }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next,
    staleTime: 30_000,
  });
  const rows = useMemo(() => reels.data?.pages.flatMap((p) => p.rows) ?? [], [reels.data]);
  const total = reels.data?.pages[0]?.total ?? null;
  const unfiltered = !search.q && !search.status && !search.format && !search.channel && !search.tags && !search.date && !search.collection && !search.source && search.archived !== "1";
  // Brand reels (made by Gravity Pants or live on Aimanté) sit apart from the keyset-paged own list; only title search and Source apply.
  const brandOnlyFilters = !search.status && !search.format && !search.channel && !search.tags && !search.date && !search.collection && search.archived !== "1";
  const homeFn = useServerFn(getBrandHome);
  const brandReels = useQuery({ queryKey: ["reels-brand", ws], queryFn: () => homeFn({ data: { workspaceId: ws, brandOnly: true } }), staleTime: 5 * 60_000, enabled: brandOnlyFilters && scope.origins.length > 0 });
  const brandRows = (brandReels.data?.reels ?? []).filter((r) => r.origin !== "own" && (scope.origins as string[]).includes(r.origin) && (!search.q || r.title.toLowerCase().includes(search.q.trim().toLowerCase())));
  const connections = useReelConnections().data;
  const shopify = connections?.shopify ?? null;
  const googleAds = connections?.googleAds === "ready" && connections.canManage;
  const few = unfiltered && reels.isSuccess && rows.length < 3;
  const empty = few && rows.length === 0;
  const access = usePlanAccess();
  // Free workspaces with nothing yet start from a product link; everyone else keeps the photo drop.
  const freeStart = !!access.data && !access.data.admin && !access.data.tier;

  const colsFn = useServerFn(listCollections);
  const meta = useQuery({ queryKey: ["reel-collections", ws], queryFn: () => colsFn({ data: { workspaceId: ws } }) });
  const refreshAll = () => { void qc.invalidateQueries({ queryKey: ["reels", ws] }); void qc.invalidateQueries({ queryKey: ["reel-collections", ws] }); void qc.invalidateQueries({ queryKey: projectKeys.all }); };

  const [selected, setSelected] = useState<Set<string>>(new Set());
  useEffect(() => setSelected(new Set()), [JSON.stringify(filterKey)]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const { startFromFiles, busy, dialog } = useNewAdFromPhotos();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [sidebar, setSidebar] = useState(false);

  return (
    <main
      className="mx-auto max-w-[1280px] px-4 py-7 sm:py-10 md:px-6"
      onDragOver={(e) => { if (!few && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { if (few) return; e.preventDefault(); setDragging(false); void startFromFiles(Array.from(e.dataTransfer.files)); }}
    >
      {welcome && <TrialUnlocked onClose={() => setWelcome(false)} />}
      {dialog}
      <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; void startFromFiles(f); }} />
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/85" onDragLeave={() => setDragging(false)}>
          <div className="rounded-sm border-2 border-dashed border-ap-blue px-10 py-12 text-center text-[19px] font-semibold">Drop photos to start a new reel</div>
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[34px] font-bold leading-none tracking-[-0.02em]">Reels</h1>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/templates" className="inline-flex h-10 items-center rounded-lg border border-border px-4 text-[14px] font-medium">Start from a template</Link>
          <Link to="/app/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-[14px] font-medium text-primary-foreground">
            <Plus size={16} strokeWidth={1.7} />{busy ? "Uploading…" : "New reel from photos"}
          </Link>
        </div>
      </header>

      <nav className="mt-6 flex gap-1 border-b border-border" aria-label="Reels sections">
        {([["all", "All reels"], ["exports", "Exports"]] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => set({ tab: id })} aria-current={search.tab === id || (id === "all" && search.tab !== "exports") ? "page" : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-[15px] font-medium text-secondary-text aria-[current=page]:border-ap-blue aria-[current=page]:text-foreground">{label}</button>
        ))}
      </nav>

      {search.tab === "exports" ? <div className="-mx-4 sm:-mx-8 lg:-mx-12"><ExportsPage /></div> : (
        <>
          {empty && (freeStart ? (
            <div className="mx-auto mt-6 max-w-[860px] space-y-4">
              <FromLink start format="4:5" kitId={null} />
              <p className="text-center text-[13px] text-secondary-text">Or start with your own photos</p>
              <DropZone />
            </div>
          ) : <div className="mx-auto mt-6 max-w-[860px]"><DropZone spacious /></div>)}
          <div className="mt-5 flex gap-6">
            <CollectionsSidebar open={sidebar} onClose={() => setSidebar(false)} collections={meta.data?.collections ?? []} current={search.collection} onPick={(id) => { set({ collection: id }); setSidebar(false); }} ws={ws} onChange={refreshAll} />
            <div className="min-w-0 flex-1">
              {few && !empty && <div className="mb-3"><DropHint /></div>}
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setSidebar(true)} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-[14px] min-[1280px]:hidden"><PanelLeft size={16} strokeWidth={1.7} />Collections</button>
                <label className="relative min-w-[220px] flex-1">
                  <Search size={16} strokeWidth={1.7} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-secondary-text" />
                  <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search titles, tags and collections" aria-label="Search reels" className="h-10 w-full rounded-sm border border-border bg-card pl-9 pr-3 text-[15px]" />
                </label>
                <select aria-label="Sort" value={search.sort} onChange={(e) => set({ sort: e.target.value })} className="h-10 rounded-lg border border-border bg-card px-3 text-[14px]">
                  {SORT_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
                <div className="flex rounded-lg border border-border p-0.5" role="group" aria-label="Layout">
                  <button type="button" aria-pressed={view === "grid"} onClick={() => setView("grid")} className="flex h-8 w-9 items-center justify-center rounded-lg aria-pressed:bg-ap-panel" aria-label="Grid"><LayoutGrid size={16} strokeWidth={1.7} /></button>
                  <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className="flex h-8 w-9 items-center justify-center rounded-lg aria-pressed:bg-ap-panel" aria-label="List"><List size={16} strokeWidth={1.7} /></button>
                </div>
              </div>
              <Filters search={search} set={set} />
              <SavedViews views={meta.data?.views ?? []} search={search} ws={ws} onChange={refreshAll} onApply={(p) => void navigate({ search: { ...Object.fromEntries(FILTER_KEYS.map((k) => [k, ""])), sort: "newest", ...p, tab: "all" } as ReelsSearch, replace: true })} />
              <div className="mt-4 flex items-center justify-between text-[14px] text-secondary-text">
                <span className="tabular-nums">{approxTotal(total)}</span>
                {rows.length > 0 && <label className="flex items-center gap-2"><input type="checkbox" checked={rows.length > 0 && rows.every((r) => selected.has(r.id))} onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())} />Select all on this page</label>}
              </div>
              {brandOnlyFilters && brandRows.length > 0 && <BrandSection reels={brandRows} />}
              {!scope.own ? (brandRows.length === 0 && !brandReels.isLoading ? <p className="mt-6 text-[15px] text-secondary-text">No reels match these filters.</p> : null) : reels.isLoading ? <Skeletons view={view} /> : reels.isError ? (
                <p role="alert" className="mt-6 text-[15px]">Your reels couldn't load. <button type="button" className="text-link" onClick={() => void reels.refetch()}>Try again</button></p>
              ) : rows.length === 0 ? (
                <p className="mt-6 text-[15px] text-secondary-text">{unfiltered ? "No reels yet. Drop in a few photos to make your first." : "No reels match these filters."}</p>
              ) : (
                <ReelsGrid list={JSON.stringify(filterKey)} rows={rows} view={view} selected={selected} toggle={toggle} hasMore={!!reels.hasNextPage} loading={reels.isFetchingNextPage} more={() => void reels.fetchNextPage()} />
              )}
            </div>
          </div>
          {selected.size > 0 && <BulkBar ids={[...selected]} names={new Map(rows.map((r) => [r.id, r.name]))} shopify={shopify} googleAds={googleAds} ws={ws} collections={meta.data?.collections ?? []} archived={search.archived === "1"} onDone={() => { setSelected(new Set()); refreshAll(); }} onClear={() => setSelected(new Set())} />}
        </>
      )}
    </main>
  );
}

/** Post-signup intent handling that used to live on Reels. */
function useWelcome(search: ReelsSearch) {
  const navigate = useNavigate();
  useEffect(() => {
    if (search.template) { sessionStorage.removeItem("gravity-pants:example"); void navigate({ to: "/app/templates", search: { template: search.template }, replace: true }); return; }
    const pending = sessionStorage.getItem("gravity-pants:pending-plan");
    if (pending || search.plan) void supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      try {
        const choice = search.plan ? { plan: search.plan, billing: search.billing } : JSON.parse(pending ?? "null");
        const p = PLANS.find((item) => item.id === choice?.plan);
        if (p && (choice.billing === "monthly" || (choice.billing === "yearly" && p.yearly !== null))) rememberSignupChoice(data.user.id, choice);
      } catch { /* Ignore malformed saved intent. */ }
      sessionStorage.removeItem("gravity-pants:pending-plan");
    });
    if (search.welcome || search.plan || search.billing) void navigate({ to: "/app/reels", search: reelsSearchSchema.parse({}), replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className="h-8 whitespace-nowrap rounded-lg border border-border px-3 text-[13px] aria-pressed:border-ap-blue aria-pressed:bg-ap-soft-blue aria-pressed:text-ap-blue-strong">{children}</button>;
}

function Filters({ search, set }: { search: ReelsSearch; set: (p: Partial<ReelsSearch>) => void }) {
  const [tag, setTag] = useState("");
  const groups: { key: "status" | "format" | "channel" | "source"; label: string; opts: { id: string; label: string }[] }[] = [
    { key: "status", label: "Status", opts: STATUS_OPTIONS.map((o) => ({ ...o })) },
    { key: "format", label: "Format", opts: FORMAT_OPTIONS.map((f) => ({ id: f, label: f })) },
    { key: "channel", label: "Channel", opts: CHANNEL_OPTIONS.map((o) => ({ ...o })) },
    { key: "source", label: "Source", opts: SOURCE_OPTIONS.map((o) => ({ ...o })) },
  ];
  return (
    <div className="mt-3 flex flex-col gap-2">
      {groups.map((g) => (
        <div key={g.key} className="flex flex-wrap items-center gap-1.5">
          <span className="w-16 text-[13px] text-secondary-text">{g.label}</span>
          {g.opts.map((o) => <Chip key={o.id} on={splitList(search[g.key]).includes(o.id)} onClick={() => set({ [g.key]: toggleIn(search[g.key], o.id) })}>{o.label}</Chip>)}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-16 text-[13px] text-secondary-text">Date</span>
        {DATE_OPTIONS.map((o) => <Chip key={o.id} on={search.date === o.id} onClick={() => set({ date: search.date === o.id ? "" : o.id })}>{o.label}</Chip>)}
        {search.date === "custom" && <>
          <input type="date" aria-label="From" value={search.from} onChange={(e) => set({ from: e.target.value })} className="h-8 rounded-sm border border-border bg-card px-2 text-[13px]" />
          <input type="date" aria-label="To" value={search.to} onChange={(e) => set({ to: e.target.value })} className="h-8 rounded-sm border border-border bg-card px-2 text-[13px]" />
        </>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-16 text-[13px] text-secondary-text">Tags</span>
        {splitList(search.tags).map((t) => <Chip key={t} on onClick={() => set({ tags: toggleIn(search.tags, t) })}>{t} <X size={12} strokeWidth={1.7} className="inline" /></Chip>)}
        <form onSubmit={(e) => { e.preventDefault(); if (tag.trim()) set({ tags: toggleIn(search.tags, tag.trim().toLowerCase()) }); setTag(""); }}>
          <input value={tag} onChange={(e) => setTag(e.target.value)} placeholder="Add tag filter" aria-label="Filter by tag" className="h-8 w-32 rounded-sm border border-border bg-card px-2 text-[13px]" />
        </form>
        <label className="ml-auto flex items-center gap-2 text-[13px]"><input type="checkbox" checked={search.archived === "1"} onChange={(e) => set({ archived: e.target.checked ? "1" : "" })} />Show archived</label>
      </div>
    </div>
  );
}

function SavedViews({ views, search, ws, onChange, onApply }: { views: { id: string; name: string; params: Record<string, string> }[]; search: ReelsSearch; ws: string; onChange: () => void; onApply: (p: Record<string, string>) => void }) {
  const save = useServerFn(saveView);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const params = Object.fromEntries(FILTER_KEYS.map((k) => [k, search[k]]).filter(([, v]) => v && v !== "newest")) as Record<string, string>;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {views.map((v) => (
        <span key={v.id} className="inline-flex h-8 items-center rounded-lg bg-ap-panel text-[13px]">
          <button type="button" className="px-3" onClick={() => onApply(v.params)}>{v.name}</button>
          <button type="button" aria-label={`Remove ${v.name}`} className="pr-2 text-secondary-text" onClick={() => void save({ data: { workspaceId: ws, id: v.id, remove: true } }).then(onChange)}><X size={12} strokeWidth={1.7} /></button>
        </span>
      ))}
      {naming ? (
        <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void save({ data: { workspaceId: ws, name, params } }).then(() => { setNaming(false); setName(""); onChange(); toast.success("View saved"); }).catch((er: Error) => toast.error(er.message)); }}>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Name this view" className="h-8 rounded-sm border border-border bg-card px-2 text-[13px]" />
          <button className="h-8 rounded-lg bg-primary px-3 text-[13px] text-primary-foreground">Save</button>
        </form>
      ) : Object.keys(params).length > 0 && <button type="button" onClick={() => setNaming(true)} className="h-8 px-2 text-[13px] text-link">Save this view</button>}
    </div>
  );
}

function CollectionsSidebar({ open, onClose, collections, current, onPick, ws, onChange }: { open: boolean; onClose: () => void; collections: { id: string; name: string; count: number }[]; current: string; onPick: (id: string) => void; ws: string; onChange: () => void }) {
  const save = useServerFn(saveCollection);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const run = (p: Promise<unknown>) => p.then(onChange).catch((e: Error) => toast.error(e.message));
  const body = (
    <div className="w-[220px] shrink-0">
      <div className="flex items-center justify-between"><h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">Collections</h2>
        <button type="button" className="min-[1280px]:hidden" aria-label="Close" onClick={onClose}><X size={16} strokeWidth={1.7} /></button></div>
      <ul className="mt-2 space-y-0.5 text-[14px]">
        <li><button type="button" onClick={() => onPick("")} className={`w-full rounded-sm px-2 py-1.5 text-left ${!current ? "bg-ap-panel font-medium" : ""}`}>All reels</button></li>
        {collections.map((c) => (
          <li key={c.id} className="group flex items-center">
            <button type="button" onClick={() => onPick(c.id)} className={`flex flex-1 justify-between rounded-sm px-2 py-1.5 text-left ${current === c.id ? "bg-ap-panel font-medium" : ""}`}><span className="truncate">{c.name}</span><span className="tabular-nums text-secondary-text">{c.count}</span></button>
            <button type="button" aria-label={`Rename ${c.name}`} className="px-1 text-[12px] text-link opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => { const n = window.prompt("Rename collection", c.name); if (n?.trim()) void run(save({ data: { workspaceId: ws, id: c.id, name: n.trim() } })); }}>Rename</button>
            <button type="button" aria-label={`Delete ${c.name}`} className="px-1 text-secondary-text opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => { if (window.confirm(`Delete "${c.name}"? The reels stay in your library.`)) void run(save({ data: { workspaceId: ws, id: c.id, remove: true } })).then(() => current === c.id && onPick("")); }}><Trash2 size={14} strokeWidth={1.7} /></button>
          </li>
        ))}
      </ul>
      {adding ? (
        <form className="mt-2 flex gap-1" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void run(save({ data: { workspaceId: ws, name: name.trim() } })); setAdding(false); setName(""); }}>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Collection name" className="h-8 min-w-0 flex-1 rounded-sm border border-border bg-card px-2 text-[13px]" />
          <button className="h-8 rounded-lg bg-primary px-2 text-[13px] text-primary-foreground">Add</button>
        </form>
      ) : <button type="button" onClick={() => setAdding(true)} className="mt-2 flex items-center gap-1 px-2 text-[14px] text-link"><Plus size={14} strokeWidth={1.7} />New collection</button>}
    </div>
  );
  return (
    <>
      <aside className="hidden min-[1280px]:block">{body}</aside>
      {open && <div className="fixed inset-0 z-40 bg-background/95 p-5 min-[1280px]:hidden">{body}</div>}
    </>
  );
}

function Skeletons({ view }: { view: string }) {
  return view === "list"
    ? <div className="mt-4 space-y-2">{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-sm bg-card shadow-card" />)}</div>
    : <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-sm bg-card shadow-card" />)}</div>;
}

function useColumns(ref: React.RefObject<HTMLDivElement | null>, view: string) {
  const [cols, setCols] = useState(4);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => { const w = e?.contentRect.width ?? 1000; setCols(view === "list" ? 1 : w < 520 ? 2 : w < 820 ? 3 : w < 1000 ? 4 : w < 1400 ? 5 : 6); });
    ro.observe(el); return () => ro.disconnect();
  }, [ref, view]);
  return cols;
}

function ReelsGrid({ list, rows, view, selected, toggle, hasMore, loading, more }: { list: string; rows: ReelRow[]; view: string; selected: Set<string>; toggle: (id: string) => void; hasMore: boolean; loading: boolean; more: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  // Keep confirmation outside window-virtualized rows, which can unmount on scroll lock.
  const [trashing, setTrashing] = useState<ReelRow | null>(null);
  const trashTrigger = useRef<HTMLButtonElement | null>(null);
  const trashScroll = useRef(0);
  const [holdingRows, setHoldingRows] = useState(false);
  const askTrash = (r: ReelRow, trigger: HTMLButtonElement) => { trashTrigger.current = trigger; trashScroll.current = window.scrollY; setHoldingRows(true); setTrashing(r); };
  const cols = useColumns(ref, view);
  const lines = Math.ceil(rows.length / cols);
  const [offset, setOffset] = useState(0);
  useEffect(() => { setOffset(ref.current?.offsetTop ?? 0); }, [cols]);
  const v = useWindowVirtualizer({ count: lines, estimateSize: () => (view === "list" ? 76 : 360), overscan: 3, scrollMargin: offset });
  const liveItems = v.getVirtualItems();
  const heldItems = useRef(liveItems);
  if (!holdingRows) heldItems.current = liveItems;
  const items = holdingRows ? heldItems.current : liveItems;
  const lastIdx = items[items.length - 1]?.index ?? 0;
  useEffect(() => { if (hasMore && !loading && lastIdx >= lines - 2) more(); }, [lastIdx, lines, hasMore, loading]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className="mt-3">
      <TrashReelDialog r={trashing} onClose={() => setTrashing(null)} trigger={trashTrigger} scroll={trashScroll} onRestored={() => setHoldingRows(false)} />
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {items.map((it) => (
          <div key={it.key} data-index={it.index} ref={v.measureElement} style={{ position: "absolute", top: 0, left: 0, width: "100%", transform: `translateY(${it.start - v.options.scrollMargin}px)` }}>
            <div className={view === "list" ? "pb-2" : "grid gap-4 pb-6"} style={view === "list" ? undefined : { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {rows.slice(it.index * cols, it.index * cols + cols).map((r) => view === "list"
                ? <ReelListRow key={r.id} list={list} r={r} checked={selected.has(r.id)} toggle={toggle} onTrash={askTrash} />
                : <ReelCard key={r.id} list={list} r={r} checked={selected.has(r.id)} toggle={toggle} onTrash={askTrash} />)}
            </div>
          </div>
        ))}
      </div>
      {hasMore && <div className="mt-2 flex justify-center"><button type="button" disabled={loading} onClick={more} className="h-10 rounded-lg border border-border px-5 text-[14px]">{loading ? "Loading…" : "Load more"}</button></div>}
    </div>
  );
}

function Badges({ r }: { r: ReelRow }) {
  return (
    <div className="flex flex-wrap gap-1">
      {r.archived ? <StatusBadge label="Archived" /> : r.exported ? <StatusBadge label="Exported" /> : <StatusBadge label="Draft" />}
      {r.onAimante && <StatusBadge label="On Aimanté" />}
      {r.metaStatus && <MetaStatusBadge status={r.metaStatus} />}
    </div>
  );
}

/** Rests 150ms on a card before fetching the reel page's summary, so passing the pointer across the grid costs nothing. */
function usePrefetch(id: string) {
  const qc = useQueryClient();
  const load = useServerFn(getReelSummary);
  const t = useRef<number | null>(null);
  return {
    onPointerEnter: () => { t.current = window.setTimeout(() => { const ws = getWorkspaceId(); void qc.prefetchQuery({ queryKey: summaryKey(ws, id), queryFn: () => load({ data: { workspaceId: ws, id } }), staleTime: 60_000 }); }, 150); },
    onPointerLeave: () => { if (t.current) window.clearTimeout(t.current); },
  };
}

function meta(r: ReelRow) { return [r.durationSec ? formatSeconds(r.durationSec) : null, r.formats.join(", ") || null].filter(Boolean).join(" · "); }

function TrashReelDialog({ r, onClose, trigger, scroll, onRestored }: { r: ReelRow | null; onClose: () => void; trigger: React.RefObject<HTMLButtonElement | null>; scroll: React.RefObject<number>; onRestored: () => void }) {
  const trash = useSetTrashed();
  const qc = useQueryClient();
  const ws = getWorkspaceId();
  const refresh = (id: string) => {
    void qc.invalidateQueries({ queryKey: ["reels", ws] });
    void qc.invalidateQueries({ queryKey: ["reel-collections", ws] });
    void qc.invalidateQueries({ queryKey: summaryKey(ws, id) });
  };
  const move = () => {
    if (!r || trash.isPending) return;
    trash.mutate({ id: r.id, trashed: true }, {
    onSuccess: () => {
      refresh(r.id);
      onClose();
      toast(`"${r.name}" moved to Trash`, {
        duration: 10000,
        action: { label: "Undo", onClick: () => trash.mutate({ id: r.id, trashed: false }, {
          onSuccess: () => refresh(r.id),
          onError: () => toast.error("This reel couldn't be restored. Try again."),
        }) },
      });
    },
    onError: () => toast.error("This reel couldn't be moved to Trash. Only its creator or a team admin can delete it."),
  });
  };
  return <AlertDialog open={!!r} onOpenChange={(open) => { if (!open && !trash.isPending) onClose(); }}>
    <AlertDialogContent className="w-[calc(100%_-_2rem)] rounded-sm" onCloseAutoFocus={(event) => {
      event.preventDefault();
      const id = trigger.current?.dataset["trashReel"];
      window.scrollTo({ top: scroll.current, behavior: "instant" });
      // Scroll restoration remounts a virtual row before its replacement can receive focus.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const button = id ? document.querySelector<HTMLButtonElement>(`button[data-trash-reel="${id}"]`) : null;
        if (button) button.focus({ preventScroll: true });
        else document.querySelector<HTMLInputElement>('input[aria-label="Search reels"]')?.focus({ preventScroll: true });
        onRestored();
      }));
    }}>
      <AlertDialogHeader>
        <AlertDialogTitle>Move "{r?.name}" to Trash?</AlertDialogTitle>
        <AlertDialogDescription>This removes the reel from your library, without permanently deleting its files. You can Undo immediately after moving it. Exports still count toward your plan.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={trash.isPending}>Cancel</AlertDialogCancel>
        <AlertDialogAction disabled={trash.isPending} onClick={(event) => { event.preventDefault(); move(); }} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{trash.isPending ? "Moving…" : "Move to Trash"}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

function TrashReelButton({ r, onTrash, className = "" }: { r: ReelRow; onTrash: (r: ReelRow, trigger: HTMLButtonElement) => void; className?: string }) {
  return <button type="button" data-trash-reel={r.id} aria-label={`Move ${r.name} to Trash`} onClick={(event) => onTrash(r, event.currentTarget)} className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-card/95 text-destructive shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${className}`}>
    <Trash2 size={18} strokeWidth={1.7} />
  </button>;
}

function ReelCard({ list, r, checked, toggle, onTrash }: { list: string; r: ReelRow; checked: boolean; toggle: (id: string) => void; onTrash: (r: ReelRow, trigger: HTMLButtonElement) => void }) {
  const pre = usePrefetch(r.id);
  const [video, setVideo] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  const hoverCapable = typeof window !== "undefined" && window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
  const enter = () => {
    pre.onPointerEnter();
    if (!hoverCapable || !r.previewPath || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    timer.current = window.setTimeout(() => void getMediaUrl(r.previewPath!).then(setVideo), 400);
  };
  const leave = () => { pre.onPointerLeave(); if (timer.current) window.clearTimeout(timer.current); setVideo(null); };
  return (
    <article className="group relative" onPointerEnter={enter} onPointerLeave={leave}>
      <label className="absolute left-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-sm bg-card/90 shadow-card">
        <input type="checkbox" aria-label={`Select ${r.name}`} checked={checked} onChange={() => toggle(r.id)} />
      </label>
      <TrashReelButton r={r} onTrash={onTrash} className="absolute right-2 top-2 z-10" />
      <Link to="/app/reel/$key" params={{ key: `own:${r.id}` }} search={{ list, tab: "" }} className="block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-ap-panel">
          {r.thumb ? <img src={r.thumb} alt="" width={320} height={400} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <ReelPlaceholder name={r.name} />}
          {video && <video src={video} muted autoPlay loop playsInline preload="none" className="absolute inset-0 h-full w-full object-cover" />}
        </div>
        <h3 className="mt-2 truncate text-[15px] font-semibold">{r.name}</h3>
      </Link>
      <p className="truncate text-[13px] tabular-nums text-secondary-text">{meta(r)}</p>
      <div className="mt-1.5"><Badges r={r} /></div>
      <p className="mt-1 text-[12px] tabular-nums text-secondary-text">Edited {when(r.updatedAt)}</p>
    </article>
  );
}

function ReelListRow({ list, r, checked, toggle, onTrash }: { list: string; r: ReelRow; checked: boolean; toggle: (id: string) => void; onTrash: (r: ReelRow, trigger: HTMLButtonElement) => void }) {
  const pre = usePrefetch(r.id);
  return (
    <div {...pre} className="flex items-center gap-3 rounded-sm bg-card px-3 py-2 shadow-card">
      <input type="checkbox" aria-label={`Select ${r.name}`} checked={checked} onChange={() => toggle(r.id)} />
      <div className="h-14 w-11 shrink-0 overflow-hidden rounded-sm bg-ap-panel">{r.thumb ? <img src={r.thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <ReelPlaceholder name={r.name} small />}</div>
      <Link to="/app/reel/$key" params={{ key: `own:${r.id}` }} search={{ list, tab: "" }} className="min-w-0 flex-1"><p className="truncate text-[15px] font-medium">{r.name}</p><p className="truncate text-[13px] tabular-nums text-secondary-text">{meta(r)}</p></Link>
      <div className="hidden w-[180px] md:block"><Badges r={r} /></div>
      <p className="hidden w-[120px] truncate text-[13px] capitalize text-secondary-text lg:block">{r.channels.join(", ") || "—"}</p>
      <p className="hidden w-[80px] text-right text-[13px] tabular-nums lg:block">{r.views7d} views</p>
      <p className="w-[100px] text-right text-[12px] tabular-nums text-secondary-text">{when(r.updatedAt)}</p>
      <TrashReelButton r={r} onTrash={onTrash} />
    </div>
  );
}

function BulkBar({ ids, names, shopify, googleAds, ws, collections, archived, onDone, onClear }: { ids: string[]; names: Map<string, string>; shopify: string | null; googleAds: boolean; ws: string; collections: { id: string; name: string }[]; archived: boolean; onDone: () => void; onClear: () => void }) {
  const access = usePlanAccess();
  const bulk = useServerFn(bulkReels);
  const dl = useServerFn(reelDownloads);
  const [menu, setMenu] = useState(false);
  const exportsFn = useServerFn(getReelExports);
  const [picking, setPicking] = useState(false);
  const [shop, setShop] = useState<{ files: { label: string; file: HomeFile }[]; skipped: string[] } | null>(null);
  const sendShopify = async () => {
    if (!access.canUse("channels")) { openUpgrade("channels"); return; }
    setPicking(true);
    try {
      const picked = await Promise.all(ids.slice(0, 40).map(async (id) => ({ id, f: pickBulkExport(await exportsFn({ data: { workspaceId: ws, id } }).catch(() => [])) })));
      const label = (id: string) => names.get(id) ?? "Untitled reel";
      const files = picked.flatMap(({ id, f }) => f ? [{ label: label(id), file: { name: f.name, kind: f.kind === "gif" ? "gif" as const : "mp4" as const, source: { type: "export" as const, projectId: id, stamp: f.stamp } } }] : []);
      const skipped = picked.filter((p) => !p.f).map((p) => label(p.id));
      if (ids.length > 40) toast(`Sending the first 40 of ${ids.length} reels.`);
      if (!files.length) toast.error(`None of these reels have a saved export yet${skipped.length ? ` (${skipped.length} skipped)` : ""}.`);
      else setShop({ files, skipped });
    } finally { setPicking(false); }
  };
  type BulkInput = { action: "archive" | "unarchive" | "collect" | "uncollect" | "tag"; collectionId?: string; tag?: string };
  const run = (data: BulkInput, msg: string) =>
    void bulk({ data: { workspaceId: ws, ids, ...data } }).then(() => { toast.success(msg); onDone(); }).catch((e: Error) => toast.error(e.message));
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[14px] hover:bg-ap-panel";
  return (
    <div role="region" aria-label="Selected reels" className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit max-w-[95vw] flex-wrap items-center gap-1 rounded-sm bg-card px-3 py-2 shadow-card">
      <span className="px-2 text-[14px] font-medium tabular-nums">{ids.length} selected</span>
      <div className="relative">
        <button type="button" className={btn} onClick={() => setMenu((m) => !m)}><FolderPlus size={16} strokeWidth={1.7} />Add to collection<ChevronDown size={14} strokeWidth={1.7} /></button>
        {menu && <ul className="absolute bottom-11 left-0 max-h-64 w-56 overflow-auto rounded-sm bg-card p-1 shadow-card">
          {collections.length ? collections.map((c) => <li key={c.id}><button type="button" className="w-full rounded-sm px-2 py-1.5 text-left text-[14px] hover:bg-ap-panel" onClick={() => { setMenu(false); run({ action: "collect", collectionId: c.id }, `Added to ${c.name}`); }}>{c.name}</button></li>)
            : <li className="px-2 py-1.5 text-[13px] text-secondary-text">Create a collection first.</li>}
        </ul>}
      </div>
      <button type="button" className={btn} onClick={() => { const t = window.prompt("Tag to add"); if (t?.trim()) run({ action: "tag", tag: t.trim() }, "Tag added"); }}><Tag size={16} strokeWidth={1.7} />Add tag</button>
      {!access.canUse("channels")
        ? <Button variant="ghost" className={btn} onClick={() => openUpgrade("channels")}>Send to Shopify</Button>
        : shopify
        ? <Button variant="ghost" className={btn} disabled={picking} onClick={() => void sendShopify()}>{picking ? "Finding exports…" : "Send to Shopify"}</Button>
        : <Link to="/app/channels" className={btn} title="Connect Shopify in Channels first">Send to Shopify</Link>}
      {!access.canUse("channels")
        ? <Button variant="ghost" className={btn} onClick={() => openUpgrade("channels")}>Send to Google Ads</Button>
        : googleAds
        ? <GoogleAdsBulkSend ws={ws} ids={ids} names={names} className={btn} onDone={onDone} />
        : <Link to="/app/channels" className={btn} title="Connect Google Ads or ask your account owner for access">Send to Google Ads</Link>}
      {shop && <ShopifyPicker files={shop.files} skipped={shop.skipped} onClose={() => setShop(null)} />}
      <button type="button" className={btn} onClick={() => void dl({ data: { workspaceId: ws, ids: ids.slice(0, 40) } }).then((files) => {
        if (!files.length) { toast.error("None of these reels have a saved export yet."); return; }
        files.forEach((f, i) => window.setTimeout(() => { const a = document.createElement("a"); a.href = f.url; a.download = f.name; a.click(); }, i * 400));
        if (files.length < ids.length) toast(`${ids.length - files.length} reel(s) have no saved export.`);
      })}><Download size={16} strokeWidth={1.7} />Download</button>
      {archived
        ? <button type="button" className={btn} onClick={() => run({ action: "unarchive" }, "Reels restored")}><Check size={16} strokeWidth={1.7} />Unarchive</button>
        : <button type="button" className={btn} onClick={() => run({ action: "archive" }, "Reels archived. Turn on Show archived to find them.")}><Archive size={16} strokeWidth={1.7} />Archive</button>}
      <button type="button" aria-label="Clear selection" className={btn} onClick={onClear}><X size={16} strokeWidth={1.7} /></button>
    </div>
  );
}

function BrandSection({ reels }: { reels: HomeReel[] }) {
  return (
    <section className="mt-5" aria-labelledby="brand-reels-heading">
      <h2 id="brand-reels-heading" className="text-[17px] font-semibold">From Gravity Pants &amp; Aimanté</h2>
      <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4 min-[1000px]:grid-cols-5 min-[1400px]:grid-cols-6">
        {reels.map((r) => (
          <li key={r.key}>
            <Link to="/app/reel/$key" params={{ key: r.key }} search={{ list: "", tab: "" }} className="block">
              <div className="aspect-[4/5] overflow-hidden rounded-sm bg-ap-panel">
                {r.posterUrl ? <img src={r.posterUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <ReelPlaceholder name={r.title} />}
              </div>
              <h3 className="mt-2 truncate text-[15px] font-semibold">{r.title}</h3>
              <p className="text-[13px] text-secondary-text">{r.origin === "staff" ? "Made by Gravity Pants" : "On Aimanté"}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
