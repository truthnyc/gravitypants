import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { META_CTAS, type MetaCta, type PublishAd } from "@/lib/meta/publish";
import { editMetaCopy, getMetaJob, getMetaObjectDetails, setMetaStatus, swapMetaVideo, updateMetaBudget } from "@/lib/meta/manage.functions";
import { getBrandHome } from "@/lib/stillframe/brand-home.functions";
import { ownerOnly, adminOnly } from "@/lib/meta/permissions";
import { PermissionGate } from "./StatusBadge";

type Level = "campaign" | "adset" | "ad";
type Mode = null | "pause" | "resume" | "budget" | "end" | "swap" | "copy";
const PAUSED = ["PAUSED", "CAMPAIGN_PAUSED", "ADSET_PAUSED"];
const field = "h-9 w-full rounded-lg border border-ap-hairline bg-ap-card px-3 text-[14px]";
const label = "mt-3 block text-[13px] font-medium";
const LEARNING = "Big budget changes can restart Meta's learning phase, so results may swing for a few days.";
const REVIEW = "The ad goes back into Meta's review and its learning phase may restart.";

type Props = { budgetHere?: boolean | undefined; level: Level; id: string; name: string; status: string | null; isOwner: boolean; canManage: boolean; onChange: () => void; inline?: boolean };

/** Pause/resume, budget, end date, swap video and edit copy for one campaign, ad set or ad.
 *  `inline` shows Pause/Resume and Budget directly in the row; less common actions stay in "⋯". */
export function MetaActions({ level, id, name, status, isOwner, canManage, onChange, budgetHere, inline }: Props) {
  const [mode, setMode] = useState<Mode>(null);
  const paused = PAUSED.includes(status ?? "");
  const holdsBudget = (budgetHere ?? level !== "campaign") && level !== "ad";
  const items: Array<[Mode, string, boolean]> = [
    ...(inline ? [] : [["pause", "Pause", !paused && (canManage || isOwner)], ["resume", "Resume", paused && isOwner], ["budget", "Budget", holdsBudget && isOwner]] as Array<[Mode, string, boolean]>),
    ["end", "End date", level === "adset" && isOwner],
    ["swap", "Swap video", level === "ad" && (canManage || isOwner)],
    ["copy", "Edit copy", level === "ad" && (canManage || isOwner)],
  ];
  const shown = items.filter((i) => i[2]);
  const dialog = mode && <ActionDialog mode={mode} level={level} id={id} name={name} onClose={() => setMode(null)} onDone={() => { setMode(null); onChange(); }} />;
  const menu = shown.length > 0 && (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`More actions for ${name}`} className="grid size-7 place-items-center rounded-lg text-ap-muted hover:bg-ap-panel"><MoreHorizontal size={16} strokeWidth={1.7} /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {shown.map(([m, l]) => <DropdownMenuItem key={l} onSelect={() => setMode(m)}>{l}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  if (!inline) return (!canManage && !isOwner) || !shown.length ? null : <span className="ml-2 inline-flex">{menu}{dialog}</span>;
  const canToggle = paused ? isOwner : canManage || isOwner;
  return (
    <span className="inline-flex items-center gap-1.5">
      {status && (
        <PermissionGate allowed={canToggle} reason={paused ? ownerOnly("resume ads") : adminOnly("pause ads")}>
          <button type="button" role="switch" aria-checked={!paused} aria-label={`${paused ? "Resume" : "Pause"} ${name}`} onClick={() => setMode(paused ? "resume" : "pause")}
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors motion-reduce:transition-none ${paused ? "bg-ap-hairline" : "bg-ap-blue"}`}>
            <span className={`absolute top-0.5 size-4 rounded-full bg-ap-card shadow-ap-soft transition-[left] motion-reduce:transition-none ${paused ? "left-0.5" : "left-[18px]"}`} />
          </button>
        </PermissionGate>
      )}
      {holdsBudget && (
        <PermissionGate allowed={isOwner} reason={ownerOnly("change budgets")}>
          <button type="button" onClick={() => setMode("budget")} className="rounded-lg px-1.5 py-0.5 text-[13px] font-medium text-ap-blue hover:underline">Budget</button>
        </PermissionGate>
      )}
      {menu}
      {dialog}
    </span>
  );
}

function ActionDialog({ mode, level, id, name, onClose, onDone }: { mode: Exclude<Mode, null>; level: Level; id: string; name: string; onClose: () => void; onDone: () => void }) {
  const details = useServerFn(getMetaObjectDetails);
  const [d, setD] = useState<Awaited<ReturnType<typeof getMetaObjectDetails>> | null>(null);
  useEffect(() => { details({ data: { workspaceId: getWorkspaceId(), level, id } }).then(setD).catch(() => setD({ ok: false, error: "Couldn't reach Meta. Try again." })); }, []);
  const title = { pause: `Pause ${name}?`, resume: `Resume ${name}?`, budget: "Budget", end: "End date", swap: "Swap video", copy: "Edit copy" }[mode];
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-[560px] overflow-y-auto font-ap">
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{name}</DialogDescription></DialogHeader>
        {!d ? <p className="flex items-center gap-2 text-[14px] text-ap-muted"><Loader2 size={14} strokeWidth={1.7} className="animate-spin" /> Checking with Meta…</p>
          : !d.ok ? <ErrorNote error={d.error} details={d.details} />
          : mode === "pause" || mode === "resume" ? <StatusForm d={d} active={mode === "resume"} onDone={onDone} onClose={onClose} />
          : mode === "budget" || mode === "end" ? <BudgetForm d={d} part={mode} onDone={onDone} />
          : <AdForm d={d} swap={mode === "swap"} onDone={onDone} />}
      </DialogContent>
    </Dialog>
  );
}

/** Plain-language error; Meta's own wording stays folded under "Details". */
function ErrorNote({ error, details }: { error: string; details?: string | null | undefined }) {
  return (
    <div role="alert" className="mt-3 text-[14px] text-destructive">
      <p>{error}</p>
      {details && <details className="mt-1 text-[12px] text-ap-muted"><summary className="cursor-pointer">Details</summary><p className="mt-1 break-words">{details}</p></details>}
    </div>
  );
}
type Failed = { error: string; details?: string | null | undefined } | null;

type D = Extract<Awaited<ReturnType<typeof getMetaObjectDetails>>, { ok: true }>;
const money = (n: number, c: string) => new Intl.NumberFormat(undefined, { style: "currency", currency: c }).format(n);

function StatusForm({ d, active, onDone, onClose }: { d: D; active: boolean; onDone: () => void; onClose: () => void }) {
  const set = useServerFn(setMetaStatus);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const r = await set({ data: { workspaceId: getWorkspaceId(), level: d.level, id: d.id, status: active ? "ACTIVE" : "PAUSED" } }).catch(() => ({ ok: false as const, error: "Couldn't reach Meta." }));
    setBusy(false);
    if (r.ok) { toast.success(active ? "Resumed in Meta." : "Paused in Meta."); onDone(); } else toast.error(r.error);
  };
  return (
    <>
      <p className="text-[14px] text-ap-muted">{active ? "Meta will start spending again on this item." : "Meta stops delivering and spending until it is resumed."}{d.budget && active ? ` Budget: ${money(d.budget.amount, d.currency)} ${d.budget.kind === "daily" ? "per day" : "in total"}.` : ""}</p>
      <DialogFooter><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={go} disabled={busy}>{active ? "Resume" : "Pause"}</Button></DialogFooter>
    </>
  );
}

function BudgetForm({ d, part, onDone }: { d: D; part: "budget" | "end"; onDone: () => void }) {
  const save = useServerFn(updateMetaBudget);
  const [amount, setAmount] = useState(d.budget ? String(d.budget.amount) : "");
  const [end, setEnd] = useState(d.endDate);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Failed>(null);
  if (!d.adsetId || (part === "budget" && !d.budget)) return <p className="text-[14px] text-ap-muted">{part === "budget" ? "This budget isn't available." : "This ad set's end date isn't available."}</p>;
  if (part === "end") return <EndForm d={d} end={end} setEnd={setEnd} busy={busy} setBusy={setBusy} failed={failed} setFailed={setFailed} save={save} onDone={onDone} />;
  if (!d.budget) return null;
  const n = Number(amount);
  const daily = d.budget.kind === "daily";
  const over = daily && d.maxDailyBudget != null && n > d.maxDailyBudget;
  const big = Number.isFinite(n) && d.budget.amount > 0 && Math.abs(n - d.budget.amount) / d.budget.amount >= 0.2;
  const go = async () => {
    if (!Number.isFinite(n) || n <= 0) { toast.error("Enter a budget above zero."); return; }
    if (over) return;
    setBusy(true); setFailed(null);
    const r = await save({ data: { workspaceId: getWorkspaceId(), adsetId: d.adsetId!, ...(n !== d.budget!.amount ? { budget: n } : {}) } }).catch(() => ({ ok: false as const, error: "Couldn't reach Meta." }));
    setBusy(false);
    if (r.ok) { toast.success("Saved in Meta."); onDone(); } else setFailed(r);
  };
  return (
    <>
      <p className="text-[13px] text-ap-muted">{d.budget.level === "campaign" ? "This campaign shares one budget across its ad sets, so the change applies to the whole campaign." : "This budget belongs to the ad set."}</p>
      <label className={label} htmlFor="mb-amount">{daily ? "Daily budget" : "Lifetime budget"} ({d.currency})</label>
      <input id="mb-amount" type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${field} tabular-nums`} />
      {daily && <p className={`mt-1 text-[12px] tabular-nums ${over ? "text-destructive" : "text-ap-muted"}`}>{d.maxDailyBudget == null ? "No maximum daily budget set on Channels." : `${over ? "Above your maximum. " : ""}Maximum: ${money(d.maxDailyBudget, d.currency)} per day.`}</p>}
      <p className="mt-2 text-[12px] text-ap-muted">End dates are set on each ad set, from its "⋯" menu.</p>
      <p className={`mt-3 rounded-sm p-3 text-[13px] ${big ? "bg-ap-soft-blue" : "text-ap-muted"}`}>{LEARNING}</p>
      {failed && <ErrorNote error={failed.error} details={failed.details} />}
      <DialogFooter><Button onClick={go} disabled={busy || over}>Save changes</Button></DialogFooter>
    </>
  );
}

function EndForm({ d, end, setEnd, busy, setBusy, failed, setFailed, save, onDone }: { d: D; end: string; setEnd: (s: string) => void; busy: boolean; setBusy: (b: boolean) => void; failed: Failed; setFailed: (f: Failed) => void; save: ReturnType<typeof useServerFn<typeof updateMetaBudget>>; onDone: () => void }) {
  const current = d.endDate;
  const go = async () => {
    if (end === current) { onDone(); return; }
    setBusy(true); setFailed(null);
    const r = await save({ data: { workspaceId: getWorkspaceId(), adsetId: d.adsetId!, endDate: end || null } }).catch(() => ({ ok: false as const, error: "Couldn't reach Meta." }));
    setBusy(false);
    if (r.ok) { toast.success("Saved in Meta."); onDone(); } else setFailed(r);
  };
  return (
    <>
      <label className={label} htmlFor="mb-end">End date for this ad set</label>
      <input id="mb-end" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={`${field} tabular-nums`} />
      <p className="mt-1 text-[12px] text-ap-muted">Ends at 11:59 pm that day{d.timezone ? ` in your ad account's time zone (${d.timezone.replace(/_/g, " ")})` : ""}. Leave empty to run with no end date.</p>
      {failed && <ErrorNote error={failed.error} details={failed.details} />}
      <DialogFooter><Button onClick={go} disabled={busy}>Save end date</Button></DialogFooter>
    </>
  );
}

function AdForm({ d, swap, onDone }: { d: D; swap: boolean; onDone: () => void }) {
  const swapFn = useServerFn(swapMetaVideo);
  const copyFn = useServerFn(editMetaCopy);
  const jobFn = useServerFn(getMetaJob);
  const homeFn = useServerFn(getBrandHome);
  const [ad, setAd] = useState<PublishAd>(d.copy ?? { message: "", headline: "", cta: "SHOP_NOW", link: "" });
  const [reels, setReels] = useState<Array<{ key: string; title: string }> | null>(swap ? null : []);
  const [key, setKey] = useState("");
  const [asNew, setAsNew] = useState(false);
  const [job, setJob] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ status: string; step: string; error: { title: string; message: string } | null } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!swap) return;
    homeFn({ data: { workspaceId: getWorkspaceId() } }).then((h) => setReels(h.reels.filter((r) => r.files.some((f) => f.kind === "mp4")).map((r) => ({ key: r.key, title: r.title })))).catch(() => setReels([]));
  }, []);
  useEffect(() => {
    if (!job) return;
    const t = setInterval(() => { void jobFn({ data: { workspaceId: getWorkspaceId(), jobId: job } }).then((p) => { if (p) setProgress(p as never); }); }, 5000);
    return () => clearInterval(t);
  }, [job]);
  useEffect(() => { if (progress?.status === "done") { toast.success(asNew ? "New paused ad added." : "Ad updated. It's back in Meta's review."); onDone(); } }, [progress?.status]);

  const go = async () => {
    if (!ad.message.trim() || !ad.headline.trim() || !ad.link.startsWith("https://")) { toast.error("Add primary text, a headline and an https link."); return; }
    if (swap && !key) { toast.error("Choose a reel."); return; }
    setBusy(true);
    const ws = getWorkspaceId();
    const r = swap
      ? await swapFn({ data: { workspaceId: ws, adId: d.id, key, title: reels?.find((x) => x.key === key)?.title ?? "Reel", mode: asNew ? "new_ad" : "swap", ad } }).catch(() => ({ ok: false as const, error: "Couldn't reach Gravity Pants." }))
      : await copyFn({ data: { workspaceId: ws, adId: d.id, ad } }).catch(() => ({ ok: false as const, error: "Couldn't reach Gravity Pants." }));
    setBusy(false);
    if (r.ok) setJob(r.jobId); else toast.error(r.error);
  };

  if (job) {
    const stepLabel: Record<string, string> = { upload: "Uploading video", processing: "Meta is processing the video", creative: "Creating the new creative", swap: "Updating the ad", ad: "Adding the new ad", done: "Done" };
    return progress?.status === "failed" && progress.error
      ? <p role="alert" className="text-[14px] text-destructive">{progress.error.title}: {progress.error.message}</p>
      : <p className="flex items-center gap-2 text-[14px] text-ap-muted"><Loader2 size={14} strokeWidth={1.7} className="animate-spin" /> {stepLabel[progress?.step ?? (swap ? "upload" : "creative")] ?? "Working"}… Each step runs within about a minute; you can close this.</p>;
  }
  return (
    <>
      {swap && (
        <>
          <label className={label} htmlFor="ma-reel">New video</label>
          {reels === null ? <p className="text-[13px] text-ap-muted">Loading reels…</p> : reels.length === 0 ? <p className="text-[13px] text-ap-muted">No other reels have an exported MP4 yet.</p> : (
            <select id="ma-reel" value={key} onChange={(e) => setKey(e.target.value)} className={field}>
              <option value="">Choose a reel</option>
              {reels.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
            </select>
          )}
        </>
      )}
      <label className={label} htmlFor="ma-msg">Primary text</label>
      <textarea id="ma-msg" rows={3} value={ad.message} onChange={(e) => setAd({ ...ad, message: e.target.value })} className={`${field} h-auto py-2`} />
      <label className={label} htmlFor="ma-head">Headline</label>
      <input id="ma-head" value={ad.headline} onChange={(e) => setAd({ ...ad, headline: e.target.value })} className={field} />
      <label className={label} htmlFor="ma-link">Link</label>
      <input id="ma-link" type="url" value={ad.link} onChange={(e) => setAd({ ...ad, link: e.target.value })} className={field} />
      <label className={label} htmlFor="ma-cta">Button</label>
      <select id="ma-cta" value={ad.cta} onChange={(e) => setAd({ ...ad, cta: e.target.value as MetaCta })} className={field}>
        {META_CTAS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select>
      {swap && (
        <label className="mt-3 flex items-center gap-2 text-[14px]">
          <input type="checkbox" checked={asNew} onChange={(e) => setAsNew(e.target.checked)} /> Add as a new ad in the same ad set instead
        </label>
      )}
      <p className="mt-3 rounded-sm bg-ap-soft-blue p-3 text-[13px]">{swap && asNew ? "The new ad is created paused, so the current ad keeps running unchanged." : REVIEW}</p>
      <DialogFooter><Button onClick={go} disabled={busy}>{swap ? (asNew ? "Add new ad" : "Swap video") : "Save copy"}</Button></DialogFooter>
    </>
  );
}
