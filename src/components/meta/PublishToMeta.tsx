import { MetaMark } from "@/components/channels/ChannelRow";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { MetaActions } from "./MetaActions";
import { MetaStatusBadge } from "./StatusBadge";
import { PlaceholderBlockNotice } from "@/components/reel/PlaceholderBlockNotice";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { budgetProblem, META_CTAS, PROGRESS, videoLabel, videoFileLabel, withUtm, type MetaCta } from "@/lib/meta/publish";
import { confirmPublish, getCreativePreviews, getReelMeta, goLive, retryPublish, startPublish } from "@/lib/meta/publish.functions";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";

const POPULAR = ["US", "GB", "CA", "AU", "DE", "FR"];
const countryName = (c: string) => COUNTRIES.find(([k]) => k === c)?.[1] ?? c;
const COUNTRIES: Array<[string, string]> = [
  ["US", "United States"], ["CA", "Canada"], ["GB", "United Kingdom"], ["IE", "Ireland"], ["AU", "Australia"], ["NZ", "New Zealand"],
  ["FR", "France"], ["DE", "Germany"], ["IT", "Italy"], ["ES", "Spain"], ["PT", "Portugal"], ["NL", "Netherlands"], ["BE", "Belgium"],
  ["CH", "Switzerland"], ["AT", "Austria"], ["SE", "Sweden"], ["NO", "Norway"], ["DK", "Denmark"], ["FI", "Finland"], ["PL", "Poland"],
  ["JP", "Japan"], ["KR", "South Korea"], ["SG", "Singapore"], ["HK", "Hong Kong"], ["AE", "United Arab Emirates"], ["MX", "Mexico"], ["BR", "Brazil"],
];
const field = "mt-1 h-9 w-full rounded border border-ap-hairline bg-ap-card px-2 text-[14px]";
const today = () => new Date().toISOString().slice(0, 10);

export { MetaStatusBadge };

export const PUBLISH_TO_META_EVENT = "gp:publish-to-meta";

/** "Publish to Meta" on the reel page: wizard, live progress, previews, status and Go live. */
export function PublishToMeta({ reelKey, title, hasVideo }: { reelKey: string; title: string; hasVideo: boolean }) {
  const access = usePlanAccess();
  const load = useServerFn(getReelMeta);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["reel-meta", reelKey],
    enabled: access.canUse("channels"),
    queryFn: () => load({ data: { workspaceId: getWorkspaceId(), key: reelKey } }),
    refetchInterval: (query) => { const j = query.state.data?.job; return j && (j.status === "queued" || j.status === "running") ? 10_000 : false; },
  });
  const [open, setOpen] = useState(false);
  const [needsExport, setNeedsExport] = useState(false);
  const m = q.data;
  // Own reels start from the top channel button; keep this listener mounted even when the box is empty.
  const startRef = useRef<() => void>(() => {});
  startRef.current = () => {
    if (!m) return;
    if (!m.ready) { toast.message("Connect Meta in Channels first."); return; }
    const j = m.job;
    const busy = j && j.payload.step !== "done" && (j.status === "queued" || j.status === "running" || j.status === "failed" || (j.status === "done" && j.payload.step === "review"));
    if (!m.canPublish) toast.message("Only owners and admins can publish to Meta.");
    else if (!busy && m.placeholderIssues.length === 0) { if (hasVideo) setOpen(true); else setNeedsExport(true); }
    document.getElementById("publish-to-meta")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  useEffect(() => {
    const h = () => startRef.current();
    window.addEventListener(PUBLISH_TO_META_EVENT, h);
    return () => window.removeEventListener(PUBLISH_TO_META_EVENT, h);
  }, []);
  const ownReel = reelKey.startsWith("own:");
  if (!access.canUse("channels")) return ownReel ? null : <Button className="mt-4" variant="outline" onClick={() => openUpgrade("channels")}><MetaMark className="w-4 shrink-0" />Publish to Meta</Button>;
  if (!m || !m.ready) return null;
  const job = m.job;
  const active = job && (job.status === "queued" || job.status === "running" || (job.status === "done" && job.payload.step === "review") || job.status === "failed");
  const refresh = () => qc.invalidateQueries({ queryKey: ["reel-meta", reelKey] });

  return (
    <>
    {(!ownReel || active || m.ads.length > 0) && <section className="mt-8 rounded bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">Meta ads</h2>
        {!ownReel && m.canPublish && !(active && job?.payload.step !== "done") && (
          <Button size="sm" variant="outline" disabled={m.placeholderIssues.length > 0} onClick={() => (hasVideo ? setOpen(true) : setNeedsExport(true))}><MetaMark className="w-4 shrink-0" />Publish to Meta</Button>
        )}
      </div>
      <PlaceholderBlockNotice issues={m.placeholderIssues} editId={m.editId} />
      {job && active && job.payload.step !== "done" && <Progress job={job} canPublish={m.canPublish} onChange={refresh} onReopen={() => setOpen(true)} />}
      {m.ads.length === 0 && !active && <p className="mt-1 text-[13px] text-secondary-text">Create a paused Facebook and Instagram ad from this reel.</p>}
      {m.ads.map((a) => <AdRow key={a.id} ad={a} isOwner={m.isOwner} canManage={m.canPublish} currency={m.currency} onChange={refresh} />)}

    </section>}

      <Dialog open={needsExport} onOpenChange={setNeedsExport}>
        <DialogContent>
          <DialogHeader><DialogTitle>Export this reel as an MP4 first</DialogTitle><DialogDescription>Meta needs the finished video file.</DialogDescription></DialogHeader>
          {reelKey.startsWith("own:") ? (
            <Button asChild><Link to="/app/ad/$id/export" params={{ id: reelKey.slice(4) }}>Export MP4</Link></Button>
          ) : <p className="text-[13px] text-secondary-text">Ask Gravity Pants to add the MP4 for this reel.</p>}
        </DialogContent>
      </Dialog>
      {open && <Wizard m={m} reelKey={reelKey} title={title} onClose={() => { setOpen(false); void refresh(); }} />}
    </>
  );
}

type M = Awaited<ReturnType<typeof getReelMeta>>;

function Progress({ job, canPublish, onChange, onReopen }: { job: NonNullable<M["job"]>; canPublish: boolean; onChange: () => void; onReopen: () => void }) {
  const retry = useServerFn(retryPublish);
  const p = job.payload;
  const at = PROGRESS.findIndex((s) => s.steps.includes(p.step));
  const waitingReview = job.status === "done" && p.step === "review";
  return (
    <div className="mt-3">
      <ol className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {PROGRESS.map((s, i) => (
          <li key={s.label} className={`inline-flex items-center gap-1 ${i < at ? "text-ap-ink" : i === at ? "font-medium text-ap-blue" : "text-secondary-text"}`}>
            {i < at ? <Check size={14} strokeWidth={1.7} /> : i === at && job.status !== "failed" && !waitingReview ? <Loader2 size={14} strokeWidth={1.7} className="animate-spin" /> : null}
            {s.label}
          </li>
        ))}
      </ol>
      {waitingReview && <p className="mt-2 text-[13px]">The draft is ready. <button className="text-ap-blue hover:underline" onClick={onReopen}>Review and create</button></p>}
      {job.status === "failed" && p.error && (
        <div role="alert" className="mt-3 rounded border border-destructive/20 bg-destructive/5 p-3">
          <p className="text-[13px] font-medium text-destructive">{p.error.title}</p>
          <p className="mt-1 text-[13px]">{p.error.message}</p>
          {canPublish && <Button className="mt-2" size="sm" variant="outline" onClick={async () => { const r = await retry({ data: { workspaceId: getWorkspaceId(), jobId: job.id } }); if (!r.ok) toast.error(r.error); onChange(); }}>Retry from this step</Button>}
        </div>
      )}
    </div>
  );
}

function AdRow({ ad, isOwner, canManage, currency, onChange }: { ad: M["ads"][number]; isOwner: boolean; canManage: boolean; currency: string; onChange: () => void }) {
  const live = useServerFn(goLive);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const paused = ad.effectiveStatus === "PAUSED" || ad.effectiveStatus === "CAMPAIGN_PAUSED" || ad.effectiveStatus === "ADSET_PAUSED";
  const money = (n: number | null) => (n == null ? "Set in Meta" : new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n));
  const date = (s: string | null) => (s ? new Date(s).toLocaleDateString(undefined, { dateStyle: "medium" }) : "No end date");
  return (
    <div className="mt-3 border-t border-ap-hairline pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[14px] font-medium">{ad.name}</span>
        <MetaStatusBadge status={ad.effectiveStatus} />
        <MetaActions level="ad" id={ad.id} name={ad.name ?? "Ad"} status={ad.effectiveStatus} isOwner={isOwner} canManage={canManage} onChange={onChange} />
        {isOwner && paused && <Button size="sm" className="ml-auto" onClick={() => setConfirm(true)}>Go live</Button>}
      </div>
      {ad.reason && <p className="mt-1 text-[13px] text-secondary-text">{ad.reason}</p>}
      {ad.creativeId && <Previews creativeId={ad.creativeId} />}
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Make this ad live?</AlertDialogTitle>
            <AlertDialogDescription>Meta will start spending once it approves the ad.</AlertDialogDescription>
          </AlertDialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[14px] tabular-nums">
            <dt className="text-secondary-text">Daily budget</dt><dd>{money(ad.dailyBudget)}</dd>
            <dt className="text-secondary-text">Starts</dt><dd>{ad.startTime ? date(ad.startTime) : "Now"}</dd>
            <dt className="text-secondary-text">Ends</dt><dd>{date(ad.endTime)}</dd>
          </dl>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={async (e) => { e.preventDefault(); setBusy(true); const r = await live({ data: { workspaceId: getWorkspaceId(), adId: ad.id } }).catch(() => ({ ok: false as const, error: "Couldn't reach Meta." })); setBusy(false); if (r.ok) { toast.success("Sent to Meta. It goes live after review."); setConfirm(false); onChange(); } else toast.error(r.error); }}>Go live</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function Previews({ creativeId }: { creativeId: string }) {
  const load = useServerFn(getCreativePreviews);
  const q = useQuery({ queryKey: ["meta-preview", creativeId], staleTime: 30 * 60_000, queryFn: () => load({ data: { workspaceId: getWorkspaceId(), creativeId } }) });
  if (q.isLoading) return <p className="mt-2 text-[13px] text-secondary-text">Loading previews…</p>;
  const items = [["Instagram Reels", q.data?.reels], ["Facebook feed", q.data?.feed]] as const;
  if (!items.some(([, s]) => s)) return <p className="mt-2 text-[13px] text-secondary-text">Previews aren't available yet.</p>;
  return (
    <div className="mt-3 flex flex-wrap gap-4">
      {items.map(([label, src]) => src ? (
        <figure key={label}>
          <iframe title={`${label} preview`} src={src} sandbox="allow-scripts allow-same-origin allow-popups" className="h-[560px] w-[300px] rounded border border-ap-hairline bg-ap-panel" />
          <figcaption className="mt-1 text-[12px] text-secondary-text">{label}</figcaption>
        </figure>
      ) : null)}
    </div>
  );
}

function Wizard({ m, reelKey, title, onClose }: { m: M; reelKey: string; title: string; onClose: () => void }) {
  const start = useServerFn(startPublish);
  const confirm = useServerFn(confirmPublish);
  const qc = useQueryClient();
  const job = m.job;
  const draft = job && job.status === "done" && job.payload.step === "review" ? job : null;
  const [step, setStep] = useState<1 | 2 | 3>(draft || (job && job.status !== "done" && job.status !== "failed") ? 3 : 1);
  const [kind, setKind] = useState<"existing" | "new">(m.adsets.length ? "existing" : "new");
  const [adsetId, setAdsetId] = useState(m.adsets[0]?.id ?? "");
  const [name, setName] = useState(`${title} — sales`);
  const [countries, setCountries] = useState<string[]>(["US"]);
  const [budget, setBudget] = useState("");
  const [video, setVideo] = useState<string | null>(m.defaultVideo);
  const [pickVideo, setPickVideo] = useState(false);
  const [countryQuery, setCountryQuery] = useState("");
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState("");
  const [headline, setHeadline] = useState(title);
  const [cta, setCta] = useState<MetaCta>("SHOP_NOW");
  const [link, setLink] = useState(m.shopUrl ?? "");
  const [busy, setBusy] = useState(false);
  const campaignName = kind === "new" ? name : m.adsets.find((a) => a.id === adsetId)?.campaignName ?? "";
  const reelId = reelKey.split(":")[1]!;
  const budgetErr = kind === "new" ? budgetProblem(Number(budget), m.maxDailyBudget) : null;
  const linkOk = /^https:\/\/[^\s]+\.[^\s]+/.test(link);
  const step1Ok = !m.placeholderIssues.length && (kind === "existing" ? !!adsetId : m.hasPixel && !!name.trim() && countries.length > 0 && !budgetErr && !!startDate && (!endDate || endDate >= startDate));
  const step2Ok = !m.placeholderIssues.length && !!message.trim() && !!headline.trim() && linkOk;

  // The draft creative is made when the brand reaches review; previews show once it exists.
  useEffect(() => {
    if (step !== 3 || !job || job.status === "done" || job.status === "failed") return;
    const t = setInterval(() => void qc.invalidateQueries({ queryKey: ["reel-meta", reelKey] }), 10_000);
    return () => clearInterval(t);
  }, [step, job, qc, reelKey]);

  const makeDraft = async () => {
    setBusy(true);
    const w = kind === "existing" ? { kind, adsetId } as const : { kind, name: name.trim(), countries, dailyBudget: Math.round(Number(budget) * 100) / 100, startDate, endDate: endDate || null } as const;
    const r = await start({ data: { workspaceId: getWorkspaceId(), key: reelKey, title, where: w, ...(video ? { videoFile: video } : {}), ad: { message: message.trim(), headline: headline.trim(), cta, link: link.trim() } } }).catch(() => ({ ok: false as const, error: "Couldn't start. Try again." }));
    setBusy(false);
    if (!r.ok) { toast.error(r.error); return; }
    setStep(3);
    await qc.invalidateQueries({ queryKey: ["reel-meta", reelKey] });
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-[720px] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Publish to Meta</DialogTitle>
          <DialogDescription>Step {step} of 3 · {step === 1 ? "Where" : step === 2 ? "Ad" : "Review"}. Everything is created paused.</DialogDescription>
        </DialogHeader>

        <PlaceholderBlockNotice issues={m.placeholderIssues} editId={m.editId} />
        {step === 1 && (
          <div className="space-y-4 text-[14px]">
            <div className="rounded bg-ap-panel px-3 py-2 text-[13px]">
              <span className="text-secondary-text">Video: </span>
              <span className="font-medium tabular-nums">{video ? videoFileLabel(video, m.exportedAt) : "This reel's MP4"}</span>
              {m.videos.length > 1 && !pickVideo && <button type="button" onClick={() => setPickVideo(true)} className="ml-2 text-ap-blue hover:underline">Change</button>}
              {pickVideo && (
                <select aria-label="Video file" className={field} value={video ?? ""} onChange={(e) => { setVideo(e.target.value); setPickVideo(false); }}>
                  {m.videos.map((v) => <option key={v} value={v}>{videoLabel(v)}</option>)}
                </select>
              )}
            </div>
            <div className="flex rounded-lg bg-ap-panel p-0.5" role="group" aria-label="Where">
              {(["existing", "new"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={`flex-1 rounded-lg px-3 py-1.5 text-[13px] ${kind === k ? "bg-ap-card font-semibold shadow-ap-soft" : "text-ap-muted"}`}>{k === "existing" ? "Add to an existing ad set" : "New sales campaign"}</button>
              ))}
            </div>
            {kind === "existing" ? (
              m.adsets.length ? (
                <label className="block font-medium">Campaign and ad set
                  <select className={field} value={adsetId} onChange={(e) => setAdsetId(e.target.value)}>
                    {m.adsets.map((a) => <option key={a.id} value={a.id}>{a.campaignName} → {a.name}</option>)}
                  </select>
                </label>
              ) : <p className="text-secondary-text">No active or paused ad sets yet. Start a new sales campaign instead.</p>
            ) : !m.hasPixel ? (
              <p className="text-secondary-text">A new sales campaign needs a pixel. <Link to="/app/channels" className="text-ap-blue hover:underline">Choose one in Channels</Link>.</p>
            ) : (
              <>
                <label className="block font-medium">Campaign name<input className={field} value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></label>
                <fieldset>
                  <legend className="font-medium">Countries</legend>
                  {countries.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5" aria-label="Selected countries">
                      {countries.map((c) => (
                        <span key={c} className="inline-flex items-center gap-1 rounded-lg border border-ap-blue bg-ap-soft-blue px-2 py-1 text-[12px] text-ap-blue-strong">
                          {countryName(c)}
                          <button type="button" aria-label={`Remove ${countryName(c)}`} onClick={() => setCountries(countries.filter((x) => x !== c))} className="grid size-4 place-items-center rounded-full hover:bg-ap-card"><X size={12} strokeWidth={1.7} /></button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className="text-secondary-text">Popular</span>
                    {POPULAR.filter((c) => !countries.includes(c)).map((c) => (
                      <button key={c} type="button" onClick={() => setCountries([...countries, c])} className="rounded-lg border border-ap-hairline px-2 py-1 hover:bg-ap-panel">+ {countryName(c)}</button>
                    ))}
                  </div>
                  <input type="search" aria-label="Search countries" placeholder="Search countries" className={field} value={countryQuery} onChange={(e) => setCountryQuery(e.target.value)} />
                  {countryQuery.trim() && (
                    <ul className="mt-1 max-h-40 overflow-y-auto rounded border border-ap-hairline bg-ap-card">
                      {COUNTRIES.filter(([code, label]) => !countries.includes(code) && (label.toLowerCase().includes(countryQuery.trim().toLowerCase()) || code.toLowerCase() === countryQuery.trim().toLowerCase())).slice(0, 8).map(([code, label]) => (
                        <li key={code}><button type="button" onClick={() => { setCountries([...countries, code]); setCountryQuery(""); }} className="w-full px-3 py-1.5 text-left text-[13px] hover:bg-ap-panel">{label}</button></li>
                      ))}
                      {COUNTRIES.every(([code, label]) => countries.includes(code) || !label.toLowerCase().includes(countryQuery.trim().toLowerCase())) && <li className="px-3 py-1.5 text-[13px] text-secondary-text">No matching country.</li>}
                    </ul>
                  )}
                </fieldset>
                <label className="block font-medium">Daily budget ({m.currency})
                  <input type="number" inputMode="decimal" min="0.01" step="0.01" className={`${field} tabular-nums`} value={budget} onChange={(e) => setBudget(e.target.value)} />
                  <span className="mt-1 block text-[12px] font-normal text-secondary-text tabular-nums">
                    {m.maxDailyBudget != null ? <>Up to {new Intl.NumberFormat(undefined, { style: "currency", currency: m.currency }).format(m.maxDailyBudget)}/day, set in <Link to="/app/channels" className="text-ap-blue hover:underline">Channels</Link></> : budgetErr}
                  </span>
                  {budget && budgetErr && m.maxDailyBudget != null && <span role="alert" className="mt-0.5 block text-[12px] font-normal text-destructive">{budgetErr}</span>}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block font-medium">Start date<input type="date" className={`${field} tabular-nums`} value={startDate} min={today()} onChange={(e) => setStartDate(e.target.value)} /></label>
                  <label className="block font-medium">End date (optional)<input type="date" className={`${field} tabular-nums`} value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} /></label>
                </div>
              </>
            )}
            <div className="flex justify-end"><Button disabled={!step1Ok} onClick={() => setStep(2)}>Next</Button></div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4 text-[14px]">
            <label className="block font-medium">Primary text<textarea className={`${field} h-24 py-2`} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
            <label className="block font-medium">Headline<input className={field} maxLength={255} value={headline} onChange={(e) => setHeadline(e.target.value)} /></label>
            <label className="block font-medium">Call to action
              <select className={field} value={cta} onChange={(e) => setCta(e.target.value as MetaCta)}>{META_CTAS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select>
            </label>
            <label className="block font-medium">Destination URL<input className={field} type="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
              {linkOk && <span className="mt-1 block break-all text-[12px] font-normal text-secondary-text">Opens {withUtm(link.trim(), campaignName, reelId)}</span>}
            </label>
            <div className="flex justify-between"><Button variant="outline" onClick={() => setStep(1)}>Back</Button><Button disabled={!step2Ok || busy} onClick={() => void makeDraft()}>{busy ? "Preparing…" : "Review"}</Button></div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 text-[14px]">
            {job && <Progress job={job} canPublish={m.canPublish} onChange={() => void qc.invalidateQueries({ queryKey: ["reel-meta", reelKey] })} onReopen={() => undefined} />}
            {draft ? (
              <>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded bg-ap-panel p-3 text-[13px] tabular-nums">
                  {draft.payload.where.kind === "new" ? (<>
                    <dt className="text-secondary-text">New campaign</dt><dd>{draft.payload.where.name}</dd>
                    <dt className="text-secondary-text">Countries</dt><dd>{draft.payload.where.countries.join(", ")}</dd>
                    <dt className="text-secondary-text">Daily budget</dt><dd>{draft.payload.where.dailyBudget.toFixed(2)} {m.currency}</dd>
                    <dt className="text-secondary-text">Dates</dt><dd>{draft.payload.where.startDate} – {draft.payload.where.endDate ?? "no end date"}</dd>
                  </>) : (<>
                    <dt className="text-secondary-text">Campaign</dt><dd>{draft.payload.where.campaignName}</dd>
                  </>)}
                  <dt className="text-secondary-text">Headline</dt><dd>{draft.payload.ad.headline}</dd>
                  <dt className="text-secondary-text">Button</dt><dd>{META_CTAS.find((c) => c.value === draft.payload.ad.cta)?.label}</dd>
                  <dt className="text-secondary-text">Status</dt><dd>Paused</dd>
                </dl>
                {draft.payload.creativeId && <Previews creativeId={draft.payload.creativeId} />}
                <div className="flex justify-end">
                  <Button disabled={busy || m.placeholderIssues.length > 0} onClick={async () => { setBusy(true); const r = await confirm({ data: { workspaceId: getWorkspaceId(), jobId: draft.id } }); setBusy(false); if (r.ok) { toast.success("Creating your paused ad"); onClose(); } else toast.error(r.error); }}>Create as paused</Button>
                </div>
              </>
            ) : job?.status !== "failed" ? <p className="text-secondary-text">Uploading the video and preparing previews. This takes a few minutes; you can close this window.</p> : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
