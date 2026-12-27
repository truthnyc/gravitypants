import { TagPicker } from "@/components/directory/TagPicker";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fragment, useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { decideReelUpdate, listReelUpdates, setReelFeatured, adminSetAimanteTitle, pinAllDirectoryVideos, adminDeleteBrand, adminDeleteReel, adminMoveReel, adminBrandDetail, adminRenameReel, adminSaveBrand, adminSaveBrandSlug, setBrandLogo, listDirectoryBrands, listDirectoryReview, resolveReport, reviewDirectoryReel } from "@/lib/directory/directory.functions";
import { BRAND_DESCRIPTION_MAX, BRAND_NAME_MAX, CATEGORIES, SLUG_MAX, REEL_DESCRIPTION_MAX, moodLabel, STATUS_LABEL, nearLimit, type Category } from "@/lib/directory/directory";
import { useMoodCatalog } from "@/lib/directory/moods";
import { AdminProductsFields, useAdminReelProducts } from "@/components/directory/ReelProductsEditor";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { setSiteReelPublished } from "@/lib/stillframe/admin-reels.functions";
import { BrandOwnership, NewBrandPage } from "@/components/admin/BrandPageAdmin";
import { listCategories } from "@/lib/directory/categories.functions";
import { subcategoriesFor } from "@/lib/directory/subcategories";
import { ChevronDown, Search, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { adminReviewLatestExport, adminReplaceLatestExport } from "@/lib/directory/directory.functions";

export const Route = createFileRoute("/_authenticated/admin/directory")({
  head: () => ({ meta: [{ title: "Directory review — Gravity Pants Admin" }, { name: "description", content: "Review reels and manage Aimanté brand details and category assignments." }, { property: "og:title", content: "Directory review — Gravity Pants Admin" }, { property: "og:description", content: "Review reels and manage Aimanté brand details and category assignments." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: AdminDirectory,
});

type Data = Awaited<ReturnType<typeof listDirectoryReview>>;
type Row = Data["reels"][number];
type Act = { id: string; action: "approve" | "reject" | "hide" | "review" | "edit"; reason?: string; tags?: string[]; moods?: string[]; category?: Category };

/** One named block on the Directory review page: its heading opens and closes the contents, and it starts closed. */
function Panel({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const headingId = useId();
  return (
    <Collapsible asChild open={open} onOpenChange={setOpen}>
      <section aria-labelledby={headingId}>
        <h2 id={headingId} className="shrink-0">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="h-auto justify-start gap-2 px-0 py-2 text-[15px] font-semibold">
              <ChevronDown strokeWidth={1.7} className={cn("size-4 shrink-0", !open && "-rotate-90")} />
              {title} <span className="tabular-nums text-secondary-text">· {count}</span>
            </Button>
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent forceMount className="data-[state=closed]:hidden">
          <div className="mt-3">{children}</div>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

/** Staff review of replacement versions for live reels: current and proposed side by side. */
function ReelUpdates({ onChanged }: { onChanged: () => void }) {
  const list = useServerFn(listReelUpdates);
  const decide = useServerFn(decideReelUpdate);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "reel-updates"], queryFn: () => list() });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, action: "approve" | "decline") => {
    setBusy(id);
    try {
      await decide({ data: { id, action, note: notes[id] || undefined } });
      toast(action === "approve" ? "Approved. The new version is live." : "Declined. The live version is unchanged.");
      void qc.invalidateQueries({ queryKey: ["admin", "reel-updates"] });
      onChanged();
    } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); }
    finally { setBusy(null); }
  };
  const rows = q.data ?? [];
  return (
    <Panel title="Reel updates" count={rows.length}>
      {!rows.length && <p className="text-[14px] text-secondary-text">No updates waiting.</p>}
      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.id} className="rounded-[4px] border border-border bg-card p-4">
            <div className="mb-3 text-[14px]"><b>{r.title}</b> · {r.brand} <span className="text-secondary-text nums">· sent {new Date(r.submitted).toLocaleString()}</span></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {([["Live now", r.live], ["Proposed", r.proposed]] as const).map(([label, src]) => (
                <div key={label}>
                  <div className="mb-1 text-[12px] font-semibold text-secondary-text">{label}</div>
                  {src ? <video src={src} controls muted playsInline className="max-h-[320px] w-full rounded-[4px] bg-muted" /> : <div className="grid h-40 place-items-center rounded-[4px] bg-muted text-[13px] text-secondary-text">No video</div>}
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input value={notes[r.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} placeholder="Note for the brand (optional)" aria-label="Note for the brand" className="h-9 min-w-[220px] flex-1 rounded-[4px] border border-border px-3 text-[14px]" maxLength={500} />
              <Button size="sm" disabled={busy === r.id} onClick={() => void run(r.id, "approve")}>Approve</Button>
              <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => void run(r.id, "decline")}>Decline</Button>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function AdminDirectory() {
  const [reelsOpen, setReelsOpen] = useState(false);
  const [reelSearch, setReelSearch] = useState("");
  const list = useServerFn(listDirectoryReview);
  const review = useServerFn(reviewDirectoryReel);
  const resolve = useServerFn(resolveReport);
  const pinAll = useServerFn(pinAllDirectoryVideos);
  const [pinning, setPinning] = useState(false);
  const pin = async () => {
    setPinning(true);
    try { const r = await pinAll(); toast.success(`Pinned ${r.pinned} · no export ${r.missing} · failed ${r.failed}`); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); }
    finally { setPinning(false); }
  };
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "directory"], queryFn: () => list() });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["admin", "directory"] });
  const act = async (a: Act, msg: string) => {
    try { await review({ data: a }); toast(msg); refresh(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); }
  };
  const reels: Row[] = q.data?.reels ?? [];
  const reelWords = reelSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchingReels = reels.filter((r) => {
    const text = [r.brand, r.ad, r.slug, r.category, ...r.tags, ...r.moods].join(" ").toLowerCase();
    return reelWords.every((word) => text.includes(word));
  });
  const reports = q.data?.reports ?? [];
  const waiting = reels.filter((r) => r.status === "in_review");
  const byId = new Map(reels.map((r) => [r.id, r]));
  return (
    <div className="space-y-8">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-[24px] font-bold tracking-[-0.02em]">Directory review</h1>
          <Button variant="outline" size="sm" onClick={pin} disabled={pinning}>{pinning ? "Pinning…" : "Pin reel videos"}</Button>
        </div>
        <p className="text-[14px] text-secondary-text">A brand's first reel waits here. After you approve it, that brand's new reels go live straight away.</p>
      </div>

      <ReelUpdates onChanged={refresh} />

      <Panel title="Waiting for review" count={waiting.length}>
        <div className="space-y-3">
          {waiting.map((r) => <ReviewCard key={r.id} r={r} act={act} />)}
          {!waiting.length && <p className="text-[14px] text-secondary-text">Nothing waiting.</p>}
        </div>
      </Panel>

      <Panel title="Reported" count={reports.length}>
        <div className="space-y-2">
          {reports.map((x) => {
            const r = byId.get(x.reelId);
            return (
              <div key={x.id} className="flex flex-wrap items-center gap-3 rounded-sm bg-card p-3 shadow-card text-[14px]">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{r ? `${r.brand} · ${r.ad}` : "Removed reel"} {r && <span className="font-normal text-secondary-text">({STATUS_LABEL[r.status]})</span>}</div>
                  <div className="text-secondary-text">{x.reason}{x.email ? ` · ${x.email}` : ""} · <span className="nums">{new Date(x.created).toLocaleString()}</span></div>
                </div>
                {r?.status === "live" && <Button size="sm" variant="plain" onClick={() => void act({ id: r.id, action: "review" }, "Pulled back into review")}>Pull back into review</Button>}
                {r?.status === "live" && <Button size="sm" variant="plain" onClick={() => void act({ id: r.id, action: "hide" }, "Hidden")}>Hide</Button>}
                {r?.status === "hidden" && <Button size="sm" variant="plain" onClick={() => void act({ id: r.id, action: "approve" }, "Visible again")}>Unhide</Button>}
                <Button size="sm" onClick={async () => { await resolve({ data: { id: x.id } }); refresh(); }}>Mark resolved</Button>
              </div>
            );
          })}
          {!reports.length && <p className="text-[14px] text-secondary-text">No open reports.</p>}
        </div>
      </Panel>

      <Collapsible asChild open={reelsOpen} onOpenChange={setReelsOpen}>
      <section aria-labelledby="all-directory-reels-heading">
        <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 id="all-directory-reels-heading" className="shrink-0">
          <CollapsibleTrigger asChild><Button variant="ghost" className="h-auto justify-start gap-2 px-0 py-2 text-[15px] font-semibold">
            <ChevronDown strokeWidth={1.7} className={cn("size-4 shrink-0", !reelsOpen && "-rotate-90")} />
            All Directory reels <span className="tabular-nums text-secondary-text">· {reels.length}</span>
          </Button></CollapsibleTrigger>
        </h2>
          <div className="relative min-w-40 max-w-sm flex-1">
            <Search strokeWidth={1.7} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary-text" />
            <Input type="search" aria-label="Search directory reels" placeholder="Search reels" value={reelSearch} onChange={(e) => { setReelSearch(e.target.value); if (e.target.value.trim()) setReelsOpen(true); }} className="rounded-sm pl-9" />
          </div>
          <span role="status" className="text-[13px] tabular-nums text-secondary-text">{matchingReels.length} of {reels.length}</span>
        </div>
        <CollapsibleContent forceMount className="data-[state=closed]:hidden">
        <div className="overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead><tr className="text-secondary-text"><th className="py-1.5">Brand</th><th>Ad</th><th>Status</th><th /></tr></thead>
          <tbody>
            {matchingReels.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="py-2"><a href={`/directory/${r.slug}`} target="_blank" rel="noreferrer" className="text-link">{r.brand}</a></td>
                <td>{r.ad}</td>
                <td>{STATUS_LABEL[r.status]}{r.note && r.status === "private" ? ` · Not approved: ${r.note}` : ""}</td>
                <td className="space-x-2 py-1.5 text-right">
                  <FeatureToggle reelId={r.id} status={r.status} featured={r.inShowcase} order={r.showcaseOrder} onChanged={refresh} />
                  {r.status === "live" && <ReplaceLatestExport reelId={r.id} title={r.ad} onChanged={refresh} />}
                  {r.status === "live" && <Button size="sm" variant="plain" onClick={() => void act({ id: r.id, action: "review" }, "Pulled back into review")}>Pull back into review</Button>}
                  {r.status === "live" && <Button size="sm" variant="plain" onClick={() => void act({ id: r.id, action: "hide" }, "Hidden")}>Hide</Button>}
                  {r.status === "hidden" && <Button size="sm" variant="plain" onClick={() => void act({ id: r.id, action: "approve" }, "Visible again")}>Unhide</Button>}
                  <ReelMoveDelete reelId={r.id} brandId={r.brand_id} onChanged={refresh} />
                </td>
              </tr>
            ))}
            {!matchingReels.length && <tr className="border-t"><td colSpan={4} className="py-3 text-secondary-text">{q.isPending ? "Loading reels…" : reels.length ? "No reels match your search." : "No directory reels yet."}</td></tr>}
          </tbody>
        </table>
        </div>
        </CollapsibleContent>
      </section>
      </Collapsible>

      <BrandAddresses />
    </div>
  );
}

function BrandAddresses() {
  const [brandsOpen, setBrandsOpen] = useState(false);
  const [brandSearch, setBrandSearch] = useState("");
  const list = useServerFn(listDirectoryBrands);
  const save = useServerFn(adminSaveBrandSlug);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "directory-brands"], queryFn: () => list() });
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const brands = q.data ?? [];
  const brandWords = brandSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matchingBrands = brands.filter((b) => {
    const text = [b.name, b.workspace, b.slug].join(" ").toLowerCase();
    return brandWords.every((word) => text.includes(word));
  });
  const startEdit = (id: string, slug: string) => { setEditing(id); setValue(slug); };
  const commit = async (id: string, old: string) => {
    const v = value.trim().toLowerCase();
    if (!v || v === old) return setEditing(null);
    setBusy(true);
    try {
      await save({ data: { brandId: id, slug: v } });
      toast.success(`Address is now gravitypants.com/directory/${v}. The old address redirects for 12 months.`);
      void qc.invalidateQueries({ queryKey: ["admin", "directory-brands"] });
      void qc.invalidateQueries({ queryKey: ["admin", "directory"] });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save the address."); }
    finally { setBusy(false); setEditing(null); }
  };
  return (
    <Collapsible asChild open={brandsOpen} onOpenChange={setBrandsOpen}>
    <section aria-labelledby="brand-pages-heading">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 id="brand-pages-heading" className="shrink-0"><CollapsibleTrigger asChild><Button variant="ghost" className="h-auto justify-start gap-2 px-0 py-2 text-[15px] font-semibold">
          <ChevronDown strokeWidth={1.7} className={cn("size-4 shrink-0", !brandsOpen && "-rotate-90")} />
          Brand pages <span className="tabular-nums text-secondary-text">· {brands.length}</span>
        </Button></CollapsibleTrigger></h2>
        <div className="relative min-w-40 max-w-sm flex-1">
          <Search strokeWidth={1.7} className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary-text" />
          <Input type="search" aria-label="Search brand pages" placeholder="Search brands" value={brandSearch} onChange={(e) => { setBrandSearch(e.target.value); if (e.target.value.trim()) setBrandsOpen(true); }} className="rounded-sm pl-9" />
        </div>
        <span role="status" className="text-[13px] tabular-nums text-secondary-text">{matchingBrands.length} of {brands.length}</span>
        <div className="ml-auto"><NewBrandPage onCreated={() => { void qc.invalidateQueries({ queryKey: ["admin", "directory-brands"] }); void qc.invalidateQueries({ queryKey: ["admin", "brand-workspaces"] }); }} /></div>
      </div>
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
      <p className="mb-3 text-[13px] text-secondary-text">Every brand page, approved or not. Open Manage to edit its details, logo and reels. Changing an address keeps the old one redirecting for 12 months.</p>
      <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <thead><tr className="text-secondary-text"><th className="py-1.5">Brand</th><th>Workspace</th><th>Address</th><th /></tr></thead>
        <tbody>
          {matchingBrands.map((b) => (
            <Fragment key={b.id}>
            <tr className="border-t">
              <td className="py-2 font-medium">{b.name}{!b.approved && <span className="ml-1.5 font-normal text-secondary-text">(not approved yet)</span>}</td>
              <td className="text-secondary-text">{b.workspace ?? "—"}</td>
              <td>
                {editing === b.id ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="text-secondary-text">/directory/</span>
                    <input autoFocus value={value} maxLength={SLUG_MAX} onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} onKeyDown={(e) => { if (e.key === "Enter") void commit(b.id, b.slug); if (e.key === "Escape") setEditing(null); }} aria-label={`Address for ${b.name}`} className="h-8 w-[180px] rounded-lg border border-border bg-card px-2 text-[13px] outline-hidden focus:border-primary" />
                    <span className={cn("text-[12px] nums", nearLimit(value.length, SLUG_MAX) ? "text-warning-text" : "text-secondary-text")}>{value.length} / {SLUG_MAX}</span>
                    <Button size="sm" disabled={busy || !/^[a-z0-9-]{3,30}$/.test(value.trim())} onClick={() => void commit(b.id, b.slug)}>Save</Button>
                  </span>
                ) : (
                  <a href={`/directory/${b.slug}`} target="_blank" rel="noreferrer" className="text-link">/directory/{b.slug}</a>
                )}
              </td>
              <td className="py-1.5 text-right">
                {editing !== b.id && <Button size="sm" variant="plain" onClick={() => startEdit(b.id, b.slug)}>Change address</Button>}
                <Button size="sm" variant="plain" onClick={() => setOpen(open === b.id ? null : b.id)}>{open === b.id ? "Close" : "Manage"}</Button>
              </td>
            </tr>
            {open === b.id && <tr><td colSpan={4} className="pb-4"><BrandPanel brandId={b.id} onChanged={() => void qc.invalidateQueries({ queryKey: ["admin", "directory-brands"] })} /></td></tr>}
            </Fragment>
          ))}
          {!matchingBrands.length && <tr className="border-t"><td colSpan={4} className="py-3 text-secondary-text">{q.isPending ? "Loading brands…" : brands.length ? "No brands match your search." : "No brands yet."}</td></tr>}
        </tbody>
      </table>
      </div>
      </CollapsibleContent>
    </section>
    </Collapsible>
  );
}

function ReviewCard({ r, act }: { r: Row; act: (a: Act, msg: string) => Promise<void> }) {
  const { forCategory } = useMoodCatalog();
  const [tags, setTags] = useState(r.tags.join(", "));
  const [moods, setMoods] = useState<string[]>(r.moods);
  const [category, setCategory] = useState<Category>((r.category as Category) ?? "Other");
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const edits = { tags: tags.split(",").map((t) => t.trim()).filter(Boolean), moods: moods as string[], category };
  const p = r.permission;
  return (
    <div className="flex flex-col gap-4 rounded-sm bg-card p-4 shadow-card sm:flex-row">
      <div className="size-36 shrink-0 overflow-hidden rounded-sm bg-control-fill">{r.poster && <img src={r.poster} alt="" className="size-full object-contain" />}</div>
      <div className="min-w-0 flex-1 space-y-2 text-[14px]">
        <div className="font-semibold">{r.brand} · {r.ad}</div>
        <div className="text-secondary-text">{r.website ? <a href={r.website} target="_blank" rel="noreferrer" className="text-link">{r.website}</a> : "No website"}{r.description ? ` · ${r.description}` : ""}</div>
        <div className="flex flex-wrap gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)} className="h-8 rounded-sm bg-control-fill px-2 text-[13px]">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <input value={tags} onChange={(e) => setTags(e.target.value)} aria-label="Tags" placeholder="Tags, comma separated" className="h-8 min-w-[220px] flex-1 rounded-sm bg-control-fill px-2 text-[13px]" />
        </div>
        <TagPicker value={moods} onChange={setMoods} moodOptions={forCategory(category)} capMoods />
        <div className="rounded-sm bg-control-fill px-3 py-2 text-[12px] text-secondary-text">
          {p ? <>Permission {p.action}: <b className="text-foreground">{p.full_name}</b>{p.job_title ? `, ${p.job_title}` : ""} · {p.email} · <span className="nums">{new Date(p.created_at).toLocaleString()}</span> · wording {p.wording_version}</> : "No permission on record"}
        </div>
        {rejecting && <input autoFocus value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Short reason, sent to the brand" className="h-9 w-full rounded-sm bg-control-fill px-2 text-[13px]" />}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!p} onClick={() => void act({ id: r.id, action: "approve", ...edits }, "Approved. The reel is live and the brand was emailed.")}>Approve</Button>
          <Button size="sm" variant="plain" onClick={() => void act({ id: r.id, action: "edit", ...edits }, "Saved")}>Save changes</Button>
          {rejecting
            ? <Button size="sm" variant="plain" disabled={!reason.trim()} onClick={() => void act({ id: r.id, action: "reject", reason }, "Not approved. The brand was emailed the reason.")}>Send rejection</Button>
            : <Button size="sm" variant="plain" onClick={() => setRejecting(true)}>Reject</Button>}
        </div>
      </div>
    </div>
  );
}

const field = "h-8 w-full rounded-sm bg-control-fill px-2 text-[13px]";

function BrandPanel({ brandId, onChanged }: { brandId: string; onChanged: () => void }) {
  const load = useServerFn(adminBrandDetail);
  const qc = useQueryClient();
  const key = ["admin", "directory-brand", brandId];
  const q = useQuery({ queryKey: key, queryFn: () => load({ data: { brandId } }) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: key }); void qc.invalidateQueries({ queryKey: ["admin", "directory"] }); onChanged(); };
  if (q.isLoading) return <div className="h-32 rounded-sm bg-control-fill" aria-busy="true" />;
  if (!q.data) return <p className="text-secondary-text">Couldn't load this brand.</p>;
  const d = q.data;
  return (
    <div className="space-y-4 rounded-sm bg-card p-4 shadow-card">
      <BrandForm key={JSON.stringify(d.brand)} b={d.brand} onSaved={refresh} />
      <BrandOwnership brandId={brandId} onChanged={onChanged} />
      {d.brand.status === "draft" && <DeleteDraftBrand brand={d.brand} hasLiveReels={d.reels.some((r) => r.status === "live" || r.inShowcase)} onDeleted={onChanged} />}
      <div>
        <div className="mb-2 font-semibold nums">Reels · {d.reels.length}</div>
        <div className="space-y-2">
          {d.reels.map((r) => <AdminReel key={r.id} r={r} brandId={brandId} onChanged={refresh} siteReels={d.siteReels} />)}
          {!d.reels.length && <p className="text-secondary-text">No reels shared yet.</p>}
        </div>
      </div>
      {d.siteReels.length > 0 && (
        <div>
          <div className="mb-2 font-semibold nums">Website reels · {d.siteReels.length}</div>
          <div className="space-y-2">
            {d.siteReels.map((r) => (
              <div key={r.id} className="space-y-1 rounded-sm border border-border p-3">
                <div className="text-[13px] text-secondary-text">Gravity Pants title: {r.title}{r.published ? "" : " · Not published"}</div>
                <AimanteTitleField reelId={r.id} kind="site" initial={r.displayTitle} onSaved={refresh} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

type Detail = Awaited<ReturnType<typeof adminBrandDetail>>;

function DeleteDraftBrand({ brand, hasLiveReels, onDeleted }: { brand: Detail["brand"]; hasLiveReels: boolean; onDeleted: () => void }) {
  const remove = useServerFn(adminDeleteBrand);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    setBusy(true); setError(null);
    try {
      await remove({ data: { brandId: brand.id } });
      setOpen(false);
      toast.success("Draft brand page deleted. Invitations are unchanged.");
      void qc.invalidateQueries({ queryKey: ["admin"] });
      onDeleted();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Couldn't delete this page. Try again."); }
    finally { setBusy(false); }
  };
  return (
    <div className="border-t border-border pt-4">
      <AlertDialog open={open} onOpenChange={(value) => { if (!busy) { setOpen(value); setError(null); } }}>
        <AlertDialogTrigger asChild><Button variant="outline" size="sm" className="text-destructive" disabled={hasLiveReels}><Trash2 className="size-4" strokeWidth={1.7} />Delete draft brand page</Button></AlertDialogTrigger>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg rounded-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {brand.name}'s draft brand page?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the draft brand page, its unpublished Directory listings, and its brand feed/catalogue if present. Original ads, photos, videos, website reels, accounts and invitations are kept. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={busy} onClick={() => void submit()}>{busy ? "Deleting…" : "Delete draft page"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {hasLiveReels && <p className="mt-2 text-sm text-secondary-text">Move this brand's live reels to another brand before deleting the draft.</p>}
    </div>
  );
}

function BrandForm({ b, onSaved }: { b: Detail["brand"]; onSaved: () => void }) {
  const save = useServerFn(adminSaveBrand);
  const logo = useServerFn(setBrandLogo);
  const { forCategory, kindOf } = useMoodCatalog();
  const [f, setF] = useState({ name: b.name, website: b.website, category: b.category as Category, subcategoryId: b.subcategoryId, description: b.description, moods: b.moods as string[], affiliated: b.affiliated, status: b.status });
  const catalog = useQuery({ queryKey: ["category-catalog"], queryFn: () => listCategories() });
  const parent = catalog.data?.find((c) => c.name === f.category && c.parent_id === null);
  const children = parent ? subcategoriesFor(catalog.data ?? [], parent.id) : [];
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try { await fn(); toast.success(msg); onSaved(); } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); } finally { setBusy(false); }
  };
  const upload = (file: File) => run(async () => {
    if (file.size > 2_000_000) throw new Error("Use a logo under 2 MB");
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    await logo({ data: { brandId: b.id, file: { base64: btoa(bin), type: file.type as "image/png" } } });
  }, "Logo updated");
  return (
    <div className="flex flex-col gap-4 sm:flex-row">
      <div className="flex shrink-0 flex-col items-center gap-2">
        <div className="flex size-24 items-center justify-center overflow-hidden rounded-sm bg-control-fill text-[24px] font-semibold text-secondary-text">
          {b.logo ? <img src={b.logo} alt={`${b.name} logo`} className="size-full object-contain" /> : b.name.slice(0, 1).toUpperCase()}
        </div>
        <label className="cursor-pointer text-[12px] text-link">
          {b.logo ? "Replace logo" : "Upload logo"}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; if (x) void upload(x); }} />
        </label>
        {b.logo && <button type="button" disabled={busy} className="text-[12px] text-secondary-text" onClick={() => void run(() => logo({ data: { brandId: b.id, file: null } }), "Logo removed")}>Remove</button>}
      </div>
      <div className="grid flex-1 gap-2 sm:grid-cols-2">
        <label className="space-y-1"><span className="flex justify-between text-[12px] text-secondary-text"><span>Brand name</span><span className={cn("nums", nearLimit(f.name.length, BRAND_NAME_MAX) && "text-warning-text")}>{f.name.length} / {BRAND_NAME_MAX}</span></span><input value={f.name} maxLength={BRAND_NAME_MAX} onChange={(e) => setF({ ...f, name: e.target.value })} className={field} /></label>
        <label className="space-y-1"><span className="text-[12px] text-secondary-text">Website</span><input value={f.website} maxLength={200} placeholder="https://" onChange={(e) => setF({ ...f, website: e.target.value })} className={field} /></label>
        <label className="space-y-1"><span className="text-[12px] text-secondary-text">Category</span><select value={f.category} onChange={(e) => { const c = e.target.value as Category; setF({ ...f, category: c, subcategoryId: null, moods: f.moods.filter((m) => kindOf(m) !== "mood" || forCategory(c).includes(m)) }); }} className={field}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <div className="min-w-0 space-y-1"><span className="text-[12px] text-secondary-text">Subcategory</span><DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="w-full justify-between" aria-label="Brand subcategory" disabled={busy || catalog.isPending || children.length === 0}><span className="truncate">{children.find((c) => c.id === f.subcategoryId)?.name ?? "None"}</span><ChevronDown className="size-4 shrink-0" strokeWidth={1.7} /></Button></DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuRadioGroup value={f.subcategoryId ?? "none"} onValueChange={(id) => setF({ ...f, subcategoryId: id === "none" ? null : id })}><DropdownMenuRadioItem value="none">None</DropdownMenuRadioItem>{children.map((c) => <DropdownMenuRadioItem key={c.id} value={c.id}>{c.name}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup></DropdownMenuContent></DropdownMenu></div>
        <div className="space-y-1 text-[12px] text-secondary-text">
          <div>Status: {b.approved ? `Approved ${new Date(b.approved).toLocaleDateString()}` : "Not approved yet"}</div>
          {b.planEnded && <div>Plan ended {new Date(b.planEnded).toLocaleDateString()}</div>}
          <a href={`/directory/${b.slug}`} target="_blank" rel="noreferrer" className="text-link">View brand page</a>
        </div>
        <label className="space-y-1"><span className="text-[12px] text-secondary-text">Publication</span><select aria-label="Brand publication" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value === "draft" ? "draft" : "live" })} className={field}><option value="draft">Draft</option><option value="live">Live</option></select></label>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={f.affiliated} onChange={(e) => setF({ ...f, affiliated: e.target.checked })} />Affiliated</label>
        <div className="space-y-1 sm:col-span-2">
          <span className="text-[12px] text-secondary-text">Moods (from the {f.category} list)</span>
          <TagPicker value={f.moods} onChange={(moods) => setF({ ...f, moods })} moodOptions={forCategory(f.category)} />
        </div>
        <label className="space-y-1 sm:col-span-2">
          <span className="flex justify-between text-[12px] text-secondary-text"><span>Brand description</span><span className={cn("nums", nearLimit(f.description.length, BRAND_DESCRIPTION_MAX) && "text-warning-text")}>{f.description.length} / {BRAND_DESCRIPTION_MAX}</span></span>
          <textarea value={f.description} maxLength={BRAND_DESCRIPTION_MAX} rows={4} onChange={(e) => setF({ ...f, description: e.target.value })} className="w-full rounded-sm bg-control-fill px-2 py-1.5 text-[13px]" />
        </label>
        <div className="sm:col-span-2"><Button size="sm" disabled={busy || !f.name.trim()} onClick={() => void run(() => save({ data: { brandId: b.id, ...f } }), "Brand page saved")}>Save details</Button></div>
      </div>
    </div>
  );
}

function AdminReel({ r, brandId, onChanged, siteReels }: { r: Detail["reels"][number]; brandId: string; onChanged: () => void; siteReels: Detail["siteReels"] }) {
  const rename = useServerFn(adminRenameReel);
  const review = useServerFn(reviewDirectoryReel);
  const moodCatalog = useMoodCatalog();
  const [title, setTitle] = useState(r.title);
  const [desc, setDesc] = useState(r.description ?? "");
  const [tags, setTags] = useState(r.tags.join(", "));
  const [moods, setMoods] = useState<string[]>(r.moods);
  const [busy, setBusy] = useState(false);
  const prod = useAdminReelProducts({ reelId: r.id });
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try { await fn(); toast.success(msg); onChanged(); } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); } finally { setBusy(false); }
  };
  const save = () => run(async () => {
    if (prod.errs.some(Boolean)) throw new Error("Fix the product rows first.");
    await prod.saveProducts();
    if (title.trim() && title.trim() !== r.title) await rename({ data: { reelId: r.id, title: title.trim() } });
    await review({ data: { id: r.id, action: "edit", tags: tags.split(",").map((t) => t.trim()).filter(Boolean), moods: moods as string[], description: desc.trim() } });
  }, "Reel saved");
  return (
    <div className="flex gap-3 rounded-sm border border-border p-3">
      <div className="size-20 shrink-0 overflow-hidden rounded-sm bg-control-fill">{r.poster && <img src={r.poster} alt="" className="size-full object-contain" />}</div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} aria-label="Reel title" className={cn(field, "max-w-[280px] font-medium")} />
          <span className="text-secondary-text">{STATUS_LABEL[r.status]}{r.note ? ` · ${r.note}` : ""}</span>
          <span className="text-secondary-text">Ad: {r.ad}{r.formats.length ? ` · ${r.formats.join(", ")}` : ""}</span>
        </div>
        <AimanteTitleField reelId={r.id} kind="directory" initial={r.displayTitle} onSaved={onChanged} />
        <FeatureToggle reelId={r.id} status={r.status} featured={r.inShowcase} order={r.showcaseOrder} onChanged={onChanged} />
        {r.inShowcase && siteReels.filter((s) => s.published).map((s) => <DuplicateSiteReel key={s.id} id={s.id} title={s.title} onChanged={onChanged} />)}
        <textarea value={desc} maxLength={REEL_DESCRIPTION_MAX} rows={2} onChange={(e) => setDesc(e.target.value)} aria-label="Reel description" placeholder="Description shown with the reel" className={cn(field, "h-auto min-h-16 resize-y py-1.5")} />
        <small className="block text-right text-[12px] nums"><span className={cn(nearLimit(desc.length, REEL_DESCRIPTION_MAX) && "text-amber-700")}>{desc.length} / {REEL_DESCRIPTION_MAX}</span></small>
        <input value={tags} onChange={(e) => setTags(e.target.value)} aria-label="Tags" placeholder="Tags, comma separated" className={field} />
        {prod.loaded && <AdminProductsFields rows={prod.rows} setRows={prod.setRows} errs={prod.errs} clicks={prod.clicks} />}
        <TagPicker value={moods} onChange={setMoods} moodOptions={moodCatalog.all} capMoods />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy} onClick={() => void save()}>Save reel</Button>
          {r.status === "live" && <ReplaceLatestExport reelId={r.id} title={r.title} onChanged={onChanged} />}
          {r.status === "in_review" && <Button size="sm" variant="plain" disabled={busy} onClick={() => void run(() => review({ data: { id: r.id, action: "approve" } }), "Approved")}>Approve</Button>}
          {r.status === "live" && <Button size="sm" variant="plain" disabled={busy} onClick={() => void run(() => review({ data: { id: r.id, action: "review" } }), "Pulled back into review")}>Pull back into review</Button>}
          {r.status === "live" && <Button size="sm" variant="plain" disabled={busy} onClick={() => void run(() => review({ data: { id: r.id, action: "hide" } }), "Hidden")}>Hide</Button>}
          {r.status === "hidden" && <Button size="sm" variant="plain" disabled={busy} onClick={() => void run(() => review({ data: { id: r.id, action: "approve" } }), "Visible again")}>Unhide</Button>}
          <ReelMoveDelete reelId={r.id} brandId={brandId} onChanged={onChanged} />
        </div>
      </div>
    </div>
  );
}

function ReplaceLatestExport({ reelId, title, onChanged }: { reelId: string; title: string; onChanged: () => void }) {
  const review = useServerFn(adminReviewLatestExport);
  const replace = useServerFn(adminReplaceLatestExport);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["admin", "latest-export", reelId], queryFn: () => review({ data: { id: reelId } }), enabled: open, staleTime: 0, retry: false });
  const approve = async () => {
    if (!q.data) return;
    setBusy(true); setError(null);
    try {
      await replace({ data: { id: reelId, source: q.data.source, current: q.data.current } });
      setOpen(false);
      toast.success("Live reel replaced with the reviewed export.");
      void qc.invalidateQueries({ queryKey: ["admin"] });
      onChanged();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Couldn't replace this reel. Try again."); }
    finally { setBusy(false); }
  };
  return <AlertDialog open={open} onOpenChange={(value) => { if (!busy) { setOpen(value); setError(null); } }}>
    <AlertDialogTrigger asChild><Button size="sm" variant="outline">Replace with latest export</Button></AlertDialogTrigger>
    <AlertDialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-sm">
      <AlertDialogHeader>
        <AlertDialogTitle>Replace {title}?</AlertDialogTitle>
        <AlertDialogDescription>Review the latest MP4 from the original ad. Approving replaces the live video immediately and clears its old preview clip. The listing, thumbnail, links, products and favorites stay unchanged. The previous video file is kept.</AlertDialogDescription>
      </AlertDialogHeader>
      {q.isFetching ? <p role="status">Loading videos for review…</p> : q.isError ? <p role="alert">{q.error instanceof Error ? q.error.message : "Couldn't load the latest export."}</p> : q.data && <div className="grid gap-4 sm:grid-cols-2">
        {([["Live now", q.data.live], ["Latest export", q.data.proposed]] as const).map(([label, src]) => <div key={label}><p className="mb-2 text-sm font-semibold">{label}</p>{src ? <video aria-label={label} src={src} controls muted playsInline preload="metadata" className="max-h-72 w-full rounded-sm bg-control-fill" /> : <p>No live video available.</p>}</div>)}
      </div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
        <Button disabled={busy || q.isFetching || q.isError || !q.data} onClick={() => void approve()}>{busy ? "Replacing…" : "Approve replacement"}</Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
}

function ReelMoveDelete({ reelId, brandId, onChanged }: { reelId: string; brandId: string; onChanged: () => void }) {
  const brands = useServerFn(listDirectoryBrands);
  const move = useServerFn(adminMoveReel);
  const del = useServerFn(adminDeleteReel);
  const qc = useQueryClient();
  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["admin", "directory-brands"], queryFn: () => brands(), enabled: moving });
  const done = (msg: string) => { toast.success(msg); setMoving(false); void qc.invalidateQueries({ queryKey: ["admin"] }); onChanged(); };
  const run = async (fn: () => Promise<unknown>, msg: string) => {
    setBusy(true);
    try { await fn(); done(msg); } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); } finally { setBusy(false); }
  };
  if (moving) return (
    <span className="inline-flex items-center gap-2">
      <select aria-label="Move to brand page" disabled={busy || !q.data} defaultValue="" onChange={(e) => e.target.value && void run(() => move({ data: { reelId, brandId: e.target.value } }), "Reel moved")} className="rounded-sm bg-control-fill px-2 py-1 text-[13px]">
        <option value="">{q.data ? "Move to…" : "Loading…"}</option>
        {(q.data ?? []).filter((b) => b.id !== brandId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select>
      <Button size="sm" variant="plain" onClick={() => setMoving(false)}>Cancel</Button>
    </span>
  );
  return (
    <>
      <Button size="sm" variant="plain" disabled={busy} onClick={() => setMoving(true)}>Move</Button>
      <Button size="sm" variant="plain" disabled={busy} className="text-destructive" onClick={() => { if (confirm("Delete this reel from the Directory? The client's ad isn't affected. This can't be undone.")) void run(() => del({ data: { reelId } }), "Reel deleted"); }}>Delete</Button>
    </>
  );
}

const AIMANTE_TITLE_HINT = "Shown on Aimanté instead of the template name. Leave empty to show the brand name.";

function AimanteTitleField({ reelId, kind, initial, onSaved }: { reelId: string; kind: "directory" | "site"; initial: string; onSaved: () => void }) {
  const set = useServerFn(adminSetAimanteTitle);
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const id = `aim-title-${reelId}`;
  const save = async () => {
    setBusy(true);
    try { await set({ data: { reelId, kind, displayTitle: v.trim() } }); toast.success("Title on Aimanté saved"); onSaved(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); }
    finally { setBusy(false); }
  };
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="flex justify-between text-[12px] text-secondary-text"><span>Title on Aimanté</span><span className="nums">{v.length} / 60</span></label>
      <div className="flex gap-2">
        <input id={id} value={v} maxLength={60} onChange={(e) => setV(e.target.value)} aria-describedby={`${id}-hint`} className={cn(field, "max-w-[320px]")} />
        <Button size="sm" variant="plain" disabled={busy || v.trim() === initial.trim()} onClick={() => void save()}>Save title</Button>
      </div>
      <p id={`${id}-hint`} className="text-[12px] text-secondary-text">{AIMANTE_TITLE_HINT}</p>
    </div>
  );
}

/** Staff switch: show a live Directory reel on the Gravity Pants Showcase and Examples pages. */
function FeatureToggle({ reelId, status, featured, order, onChanged }: { reelId: string; status: string; featured: boolean; order: number | null; onChanged: () => void }) {
  const set = useServerFn(setReelFeatured);
  const [busy, setBusy] = useState(false);
  const live = status === "live";
  const toggle = async (on: boolean) => {
    setBusy(true);
    try { await set({ data: { reelId, featured: on } }); toast.success(on ? "Featured on Showcase and Examples" : "Removed from Showcase and Examples"); onChanged(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); }
    finally { setBusy(false); }
  };
  const control = (
    <label className="inline-flex items-center gap-2 text-[13px]">
      <Switch checked={featured} disabled={!live || busy} onCheckedChange={(v) => void toggle(v)} aria-label="Feature on Showcase and Examples" />
      <span className={cn(!live && "text-secondary-text")}>Feature on Showcase and Examples</span>
    </label>
  );
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {live ? control : (
        <TooltipProvider><Tooltip><TooltipTrigger asChild><span tabIndex={0}>{control}</span></TooltipTrigger><TooltipContent>Only live reels can be featured.</TooltipContent></Tooltip></TooltipProvider>
      )}
      {featured && <span className="rounded-lg border border-primary px-2 py-0.5 text-[12px] text-primary nums">Featured{order != null ? ` · position ${Math.round(order / 10)}` : ""}</span>}
    </span>
  );
}

/** Warns when the brand still has a published website reel, so Showcase doesn't show two versions. */
function DuplicateSiteReel({ id, title, onChanged }: { id: string; title: string; onChanged: () => void }) {
  const unpublish = useServerFn(setSiteReelPublished);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-sm bg-control-fill px-3 py-2 text-[13px]">
      <span className="min-w-0 flex-1">This brand also has a website reel: {title}. Unpublish it to avoid showing two versions.</span>
      <Button size="sm" variant="plain" disabled={busy} onClick={async () => {
        setBusy(true);
        try { await unpublish({ data: { id, published: false } }); toast.success("Website reel unpublished"); onChanged(); }
        catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work"); }
        finally { setBusy(false); }
      }}>Unpublish website reel</Button>
    </div>
  );
}
