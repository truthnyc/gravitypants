import { TagPicker } from "@/components/directory/TagPicker";
import { frameWords } from "@/lib/stillframe/frame-text";
import { capMoodTags } from "@/lib/directory/tag-kinds";
import { mergeKeywords } from "@/lib/directory/keywords";
import { canFinishShare, initialShareTarget, sharePrimary } from "@/lib/directory/share-form";
import { reelMediaPath, reelPosterSize } from "@/lib/directory/published-media";
import { getReelExports, signReelDownload } from "@/lib/reels/reel-page.functions";
import { downloadsBlockedHere, saveBlob, saveFromUrl } from "@/lib/stillframe/download";
import { slugify } from "@/lib/stillframe/channels";
import { zipSync } from "fflate";
import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ChevronDown, CircleCheck, Download, X } from "lucide-react";
import { AppButton, AppField, AppInput, AppTag } from "@/components/app-ui";
import { Chip, DropdownPill, Toggle } from "@/components/app-ui/controls";
import { PublishToGravityPants } from "@/components/admin/PublishToGravityPants";
import { AdMenu, FrameStrip, StageBar, StageChip, StudioBottom, StudioCanvas, StudioKitRow, StudioPanel, StudioShell } from "@/components/app-ui/StudioLayout";
import { MAIN_SIZES, sizeLabel } from "@/lib/stillframe/main-size";
const pxOf = (f: string) => MAIN_SIZES.find((s) => s.format === f) ?? MAIN_SIZES[0]!;
const ratioOf = (f: string) => pxOf(f).width / pxOf(f).height;
import { useReelPlayer } from "@/components/editor/ReelPreview";
import { supabase } from "@/integrations/supabase/client";
import { getShareContext, shareReel } from "@/lib/directory/directory.functions";
import { BRAND_NAME_MAX, categoryOptions, GRACE_DAYS, REEL_DESCRIPTION_MAX, moodLabel, nearLimit, permissionWording, validFullName, type Category } from "@/lib/directory/directory";
import { MEDIA_BUCKET } from "@/lib/stillframe/media";
import { useBrandKits, useTemplateName, type EditorDoc } from "@/lib/stillframe/data";
import type { Format } from "@/lib/stillframe/types";
import { FORMAT_SIZE } from "@/render/formats";
import { loadImages } from "@/render/images";
import { ensureFonts, mediaPaths, renderAt, restTime, type BrandStyle } from "@/render/renderFrame";
import { useMoodCatalog } from "@/lib/directory/moods";
import { MoodRequestBox } from "@/components/directory/MoodRequestBox";
import { suggestReelMoods } from "@/lib/directory/mood-tagging.functions";
import { cn } from "@/lib/utils";

const PLAN_LABEL = { business: "Business plan", simple: "Simple plan", trial: "Trial", ended: "Plan ended" } as const;
const fmtDate = (d: string | Date) => new Date(d).toLocaleDateString(undefined, { dateStyle: "long" });

/** Poster: frame 1 drawn at its resting point (after any fade-in), never a black first frame. */
async function makePoster(doc: EditorDoc, brand: BrandStyle, frame = 0): Promise<Blob | null> {
  const format: Format = doc.project.primary_format;
  const { width, height } = FORMAT_SIZE[format];
  const { width: W, height: H } = reelPosterSize(width, height);
  const [images] = await Promise.all([loadImages(mediaPaths(doc.project, doc.frames)), ensureFonts(doc.frames, brand)]);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  renderAt(ctx, doc.project, doc.frames, format, restTime(doc.frames, Math.min(frame, Math.max(0, doc.frames.length - 1))), { width: W, height: H, images, brand });
  return new Promise((res) => canvas.toBlob((b) => res(b), "image/jpeg", 0.94));
}

function suggestionsFrom(doc: EditorDoc) {
  const photoNames = doc.frames.map((f) => (f.photo?.name ?? "").replace(/\.[a-z0-9]{2,5}$/i, "").replace(/\b(img|dsc|image|photo|screenshot|copy|final|edit)\b/gi, " ").replace(/[_\d]+/g, " "));
  const words = [...photoNames, ...doc.frames.flatMap((f) => Object.values(frameWords(f, doc.project.primary_format))), doc.project.name].join(" ");
  const stop = new Set(["the", "and", "for", "with", "your", "our", "you", "new", "from", "this", "that", "are", "all", "now", "get"]);
  return [...new Set(words.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? [])].filter((w) => !stop.has(w)).slice(0, 8);
}

export function ShareStep({ initial }: { initial: EditorDoc }) {
  const doc = initial;
  const player = useReelPlayer(doc);
  const templateName = useTemplateName(doc.project.template_id);
  const qc = useQueryClient();
  const load = useServerFn(getShareContext);
  const save = useServerFn(shareReel);
  const ctx = useQuery({ queryKey: ["share", doc.project.id], queryFn: () => load({ data: { adId: doc.project.id } }) });

  if (ctx.isLoading) return <div className="ap-flow min-h-dvh" aria-busy="true" />;
  if (!ctx.data) return <div className="ap-flow grid min-h-dvh place-items-center text-ap-muted">This reel can't be shared right now. Try again.</div>;
  return <ShareForm doc={doc} player={player} templateName={templateName} ctx={ctx.data} onSaved={() => void qc.invalidateQueries({ queryKey: ["share", doc.project.id] })} save={save} />;
}

type Ctx = Awaited<ReturnType<typeof getShareContext>>;

function ShareForm({ doc, player, templateName, ctx, save, onSaved }: {
  doc: EditorDoc; player: ReturnType<typeof useReelPlayer>; templateName: string | null; ctx: Ctx;
  save: ReturnType<typeof useServerFn<typeof shareReel>>; onSaved: () => void;
}) {
  const { data: kits } = useBrandKits();
  const locked = ctx.plan.tag === "ended";
  const navigate = useNavigate();
  const [target, setTarget] = useState<string>(() => initialShareTarget(ctx.brandChoices, ctx.currentBrandId, !!ctx.reel));
  const targetBrand = ctx.brandChoices.find((b) => b.id === target) ?? null;
  const [name, setName] = useState(ctx.brand.id ? ctx.brand.name : "");
  const [site, setSite] = useState(ctx.brand.website_url);
  const [category, setCategory] = useState<Category | "">(ctx.brand.id ? ctx.brand.category : "");
  const [desc, setDesc] = useState(ctx.reel?.description ?? "");
  const [aimTitle, setAimTitle] = useState(ctx.reel?.displayTitle || doc.project.name.slice(0, 60));
  const [tags, setTags] = useState<string[]>(() => ctx.reel ? ctx.reel.tags ?? [] : suggestionsFrom(doc).slice(0, 6));
  const [draft, setDraft] = useState("");
  const [moods, setMoods] = useState<string[]>(ctx.reel?.moods ?? []);
  const [show, setShow] = useState(ctx.reel?.status === "live" || ctx.reel?.status === "in_review");
  const [agreed, setAgreed] = useState(false);
  const [fullName, setFullName] = useState(ctx.displayName);
  const [title, setTitle] = useState("");
  const [touchedName, setTouchedName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [moreMoods, setMoreMoods] = useState(false);
  const [terms, setTerms] = useState(false);
  const [thumbFrame, setThumbFrame] = useState(0);
  const { forCategory, kindOf } = useMoodCatalog();
  const suggestFn = useServerFn(suggestReelMoods);
  const [suggesting, setSuggesting] = useState(false);
  const suggestMoods = async (replace: boolean) => {
    setSuggesting(true);
    try {
      const photoText = doc.frames.flatMap((f) => [...Object.values(frameWords(f, doc.project.primary_format)), f.photo?.name]).filter(Boolean).join(" · ").slice(0, 500);
      const res = await suggestFn({ data: { adId: doc.project.id, brand: targetBrand?.name ?? name.trim(), category: targetBrand?.category ?? (category || "Other"), title: aimTitle.trim() || undefined, description: (desc.trim() || photoText) || undefined, tags, moodsOnly: true } });
      if (res.moods.length) setMoods((cur) => { const keepOthers = replace ? cur.filter((m) => kindOf(m) !== "mood") : cur; return capMoodTags([...new Set([...keepOthers, ...res.moods.slice(0, 3)])], kindOf); });
      else if (replace) toast("No mood suggestions right now.");
    } catch { if (replace) toast.error("Couldn't suggest moods right now."); }
    finally { setSuggesting(false); }
  };
  useEffect(() => { if (!ctx.reel?.moods?.length) void suggestMoods(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const suggestions = useMemo(() => suggestionsFrom(doc).filter((s) => !tags.includes(s)), [doc, tags]);
  const brandName = targetBrand?.name ?? (name.trim() || "your brand");
  const nameOk = validFullName(fullName);
  const approved = targetBrand ? targetBrand.approved : !!ctx.brand.first_approved_at;
  const alreadyShared = ctx.reel?.status === "live" || ctx.reel?.status === "in_review";
  const snapshot = JSON.stringify([target, name, site, category, desc, aimTitle, tags, moods, show, thumbFrame, title]);
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const primary = sharePrimary({ show, hasReel: !!ctx.reel, alreadyShared, agreed, approved, changed: snapshot !== savedSnapshot });
  const canSubmit = canFinishShare({ locked, busy, show, target, hasTargetBrand: !!targetBrand, name, category, alreadyShared, agreed, validName: nameOk });

  // Saved export files, newest export only: these are the files the list and "Download all" hand over.
  const ws = doc.project.workspace_id;
  const listExports = useServerFn(getReelExports);
  const sign = useServerFn(signReelDownload);
  const exportsQ = useQuery({ queryKey: ["reel-exports", ws, doc.project.id], queryFn: () => listExports({ data: { workspaceId: ws, id: doc.project.id } }), staleTime: 60_000 });
  const saved = useMemo(() => { const all = exportsQ.data ?? []; const newest = all[0]?.stamp; return all.filter((f) => f.stamp === newest); }, [exportsQ.data]);
  const [downloading, setDownloading] = useState(false);
  const blockedHere = () => { if (!downloadsBlockedHere()) return false; toast.error("Safari doesn't allow downloads inside the editor preview. Open the preview in its own tab, or download from your live site."); return true; };
  const downloadOne = async (path: string) => {
    if (blockedHere()) return;
    try { const { url, name: file } = await sign({ data: { workspaceId: ws, id: doc.project.id, path } }); saveFromUrl(url, file); }
    catch (e) { toast.error(e instanceof Error ? e.message : "That file couldn't be downloaded. Try again."); }
  };
  const downloadAll = async () => {
    if (!saved.length || blockedHere()) return;
    if (saved.length === 1) { await downloadOne(saved[0]!.path); return; }
    setDownloading(true);
    try {
      const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
      for (const f of saved) {
        const { url } = await sign({ data: { workspaceId: ws, id: doc.project.id, path: f.path } });
        const res = await fetch(url);
        if (!res.ok) throw new Error("A file couldn't be found. It may have passed the 30-day limit.");
        entries[f.name] = [new Uint8Array(await res.arrayBuffer()), { level: 0 }];
      }
      saveBlob(new Blob([zipSync(entries) as Uint8Array<ArrayBuffer>], { type: "application/zip" }), `${slugify(doc.project.name) || "reel"}.zip`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Those files couldn't be downloaded. Try again.");
    } finally {
      setDownloading(false);
    }
  };

  const addTag = (raw: string) => {
    setTags((cur) => mergeKeywords(cur, raw));
    setDraft("");
  };
  const onTagChange = (v: string) => {
    const parts = v.split(/[,;\n]/);
    if (parts.length > 1) { setTags((cur) => mergeKeywords(cur, parts.slice(0, -1).join(","))); setDraft(parts[parts.length - 1] ?? ""); }
    else setDraft(v);
  };
  const onTagKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(draft); }
    else if (e.key === "Backspace" && !draft && tags.length) setTags(tags.slice(0, -1));
  };

  const submit = async () => {
    if (!primary.saves) {
      await navigate({ to: "/app/reels" });
      return;
    }
    setBusy(true);
    try {
      let posterPath: string | null = null;
      if (show) {
        const blob = await makePoster(doc, player.brand, thumbFrame).catch(() => null);
        if (blob) {
          const path = reelMediaPath(doc.project.workspace_id, doc.project.id, crypto.randomUUID(), 'poster');
          const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, { contentType: "image/jpeg" });
          if (!error) posterPath = path;
        }
      }
      const res = await save({ data: {
        adId: doc.project.id, brand: { name: name.trim(), website_url: site.trim(), category: (category || ctx.brand.category) as Category }, description: desc.trim(), displayTitle: aimTitle.trim(),
        tags, moods: moods as string[], show, fullName, jobTitle: title, agreed, posterPath, targetBrandId: target && target !== "__none" ? target : null,
      } });
      if (ctx.reel?.status === "live" && show) toast.success("Listing and thumbnail saved. The live video is unchanged; submit the latest export from Directory settings to replace it.");
      else if (res.status === "live") toast.success("Published. It's live in the Directory. Permission saved to your log.");
      else if (res.status === "in_review") toast.success("Submitted. Your first reel goes live after a quick review. Permission saved to your log.");
      else toast("Saved. This reel stays private.");
      setAgreed(false);
      setSavedSnapshot(snapshot);
      onSaved();
      if (primary.leaves) await navigate({ to: "/app/reels" });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "That didn't save. Try again.";
      if (/Upgrade/.test(msg)) toast.error(msg, { action: { label: "See plans", onClick: () => window.open("https://gravitypants.com/pricing", "_blank", "noopener") } });
      else toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const [thumb, setThumb] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    void makePoster(doc, player.brand, thumbFrame).then((b) => { if (b) { url = URL.createObjectURL(b); setThumb(url); } }).catch(() => undefined);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [doc, player.brand, thumbFrame]);
  const graceEnd = ctx.plan.endedAt ? new Date(new Date(ctx.plan.endedAt).getTime() + GRACE_DAYS * 86_400_000) : null;

  return (
    <StudioShell
      adId={doc.project.id}
      step="share"
      title={{ name: doc.project.name }}
      menu={<AdMenu doc={doc} />}
      kit={<StudioKitRow kits={kits} kitId={doc.project.brand_kit_id ?? null} />}
      next={<AppButton disabled={!canSubmit} onClick={() => void submit()}>{busy ? "Saving…" : primary.label}</AppButton>}
      stage={
        <>
          <StageBar label="Play">
            {doc.project.formats.map((f) => <StageChip key={f} on={f === player.format} onClick={() => { player.setFormat(f as Format); if (!player.playing) player.toggle(); }}><CircleCheck className="size-3.5 text-ap-blue" strokeWidth={1.7} />{sizeLabel(f)}</StageChip>)}
          </StageBar>
          <StudioCanvas ratio={ratioOf(player.format)} label={`${player.format} · ${pxOf(player.format).width} × ${pxOf(player.format).height}`}
            overlay={<span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg bg-ap-card px-2.5 py-1 text-[12px] font-medium text-ap-ink shadow-ap-soft inline-flex items-center gap-1.5"><CircleCheck className="size-4 text-ap-blue" strokeWidth={1.7} />Exported</span>}>
            <div className="grid h-full w-full place-items-center">{player.preview}</div>
          </StudioCanvas>
        </>
      }
      bottom={
        <StudioBottom playing={player.playing} onTogglePlay={player.toggle} time={player.time} total={player.total}
          frames={doc.frames.length} onStart={() => player.seek(0)} onPrev={() => player.seek(player.frameIndex - 1)} onNext={() => player.seek(player.frameIndex + 1)} keys
          tools={<span className="hidden md:inline">Read-only here · <Link to="/app/ad/$id/edit" params={{ id: doc.project.id }} className="text-ap-blue hover:text-ap-blue-hover">Edit frames</Link></span>}>
          <FrameStrip doc={doc} format={player.format} images={player.images} version={player.version} current={player.frameIndex} time={player.time} endSeconds={player.endSeconds} onSelect={player.seek} />
        </StudioBottom>
      }
      panel={
    <StudioPanel step="share" title="Your files are ready" description="Download them, or share the reel to the Directory."
      footer="You can download these again from ⋯ › Exports."
      tag={<>
        <span className="rounded-md border border-ap-hairline px-2 py-0.5 text-[12px] font-semibold text-ap-muted nums">{doc.project.formats.length} {doc.project.formats.length === 1 ? "size" : "sizes"} · MP4</span>
        <span className={cn("rounded-md border border-ap-hairline px-2 py-0.5 text-[12px] font-semibold", locked ? "text-ap-muted" : "text-ap-badge")}>{PLAN_LABEL[ctx.plan.tag]}</span>
      </>}>
      <AppButton size="lg" className="mb-4 w-full" disabled={!saved.length || downloading} onClick={() => void downloadAll()}>
        <Download className="size-4" strokeWidth={1.7} /> {downloading ? "Preparing your files…" : saved.length ? `Download all · ${saved.length} ${saved.length === 1 ? "file" : "files"}` : "Download all"}
      </AppButton>
      {saved.length > 0 ? (
        <ul aria-label="Exported files" className="mb-7 flex flex-col gap-2">
          {saved.map((f) => (
            <li key={f.path} className="flex items-center gap-3 rounded-[12px] bg-ap-panel px-3 py-2.5">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-ap-card">
                <span className="block rounded-[2px] bg-ap-blue" style={f.width && f.height ? (f.width >= f.height ? { width: 20, height: Math.round((20 * f.height) / f.width) } : { height: 20, width: Math.round((20 * f.width) / f.height) }) : { width: 16, height: 16 }} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="studio-mono block truncate text-[12.5px] text-ap-ink" title={f.name}>{f.name}</span>
                <span className="block truncate text-[12px] text-ap-muted nums">{f.width && f.height ? `${f.width} × ${f.height} · ` : ""}{f.kind === "zip" ? "HTML5" : f.kind.toUpperCase()} · {player.total.toFixed(1)} sec</span>
              </span>
              <button type="button" onClick={() => void downloadOne(f.path)} aria-label={`Download ${f.name}`} title="Download" className="grid size-8 min-h-0 min-w-0 shrink-0 place-items-center rounded-full text-ap-blue outline-hidden hover:bg-ap-card focus-visible:shadow-ap-focus"><Download className="size-4" strokeWidth={1.7} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mb-7 rounded-[12px] bg-ap-panel px-4 py-3.5 text-[13px] leading-snug text-ap-body">
          {exportsQ.isLoading ? "Looking for your files…" : <>
            <p className="mb-2.5">There are no saved files for this reel. Files are kept for 30 days after an export.</p>
            <Link to="/app/ad/$id/export" params={{ id: doc.project.id }} className="font-medium text-ap-blue hover:text-ap-blue-hover">Export again</Link>
          </>}
        </div>
      )}

      {ctx.plan.tag === "ended" && ctx.plan.endedAt && graceEnd && (
        <Notice tone="amber" action={<AppButton asChild size="sm"><Link to="/app/account/billing">Renew plan</Link></AppButton>}>
          Your plan ended on {fmtDate(ctx.plan.endedAt)}. Your reels stay in the Directory until {fmtDate(graceEnd)}. Renew before then to keep them live. After that they're hidden, not deleted, and come back as soon as you renew.
        </Notice>
      )}

      <section className="mb-[22px] border-t border-ap-hairline pt-5">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <h2 className="mb-1 text-[15px] font-semibold text-ap-ink">Share to the Directory <span className="font-normal text-ap-muted">· optional</span></h2>
            <p className="text-[13px] leading-snug text-ap-body">Let people find this reel on Aimanté and your brand page. We may also feature it on the Gravity Pants Showcase and Examples pages.</p>
          </div>
          <Toggle checked={show} disabled={locked} onCheckedChange={setShow} aria-label="Share to the Directory" />
        </div>

        {show && (
          <fieldset disabled={locked} className="mt-5 border-t border-ap-hairline pt-5 disabled:opacity-40">
            {ctx.plan.tag === "trial" && (
              <Notice action={<AppButton asChild size="sm"><a href="https://gravitypants.com/pricing" target="_blank" rel="noreferrer">See plans</a></AppButton>}>
                On the Free plan your brand page shows up to 3 watermark-free reels. Upgrade for unlimited reels.
              </Notice>
            )}
            {ctx.brandChoices.length > 0 && (
              <AppField label="Brand page" htmlFor="d-brand-page" className="mb-[18px]">
                <DropdownPill fill id="d-brand-page" value={target} onChange={(e) => setTarget(e.target.value)}>
                  {target === "__none" && <option value="__none" disabled>Select a brand page…</option>}
                  <option value="">{ctx.brand.id ? `${ctx.brand.name} (current brand)` : "The current brand's page"}</option>
                  {ctx.brandChoices.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </DropdownPill>
                {targetBrand && <p className="mt-1.5 text-[13px] text-ap-muted">Files this reel under {targetBrand.name}. That brand page's details stay as they are.</p>}
              </AppField>
            )}
            {!targetBrand && target !== "__none" && <div className="grid gap-x-3.5 sm:grid-cols-2">
              <AppField label="Brand name" htmlFor="d-name" className="mb-[18px]">
                <AppInput id="d-name" value={name} maxLength={BRAND_NAME_MAX} onChange={(e) => setName(e.target.value)} />
                <FieldCount value={name} max={BRAND_NAME_MAX} />
              </AppField>
              <AppField label="Category" htmlFor="d-cat" className="mb-[18px]">
                <DropdownPill fill id="d-cat" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                  {!category && <option value="" disabled>Select a category…</option>}
                  {categoryOptions(category || ctx.brand.category).map((c) => <option key={c}>{c}</option>)}
                </DropdownPill>
              </AppField>
            </div>}
            <AppField label="Title" htmlFor="d-aim-title" className="mb-[18px]">
              <AppInput id="d-aim-title" value={aimTitle} placeholder="e.g. Autumn cashmere" maxLength={60} onChange={(e) => setAimTitle(e.target.value)} />
              <FieldCount value={aimTitle} max={60} />
            </AppField>

            <AppField label="Description" htmlFor="d-desc" className="mb-[18px]">
              <textarea id="d-desc" value={desc} rows={2} maxLength={REEL_DESCRIPTION_MAX} placeholder="A short line about this reel" onChange={(e) => setDesc(e.target.value)} className="w-full resize-y bg-ap-card px-3.5 py-2.5 text-[14px] leading-[1.5]" />
              <FieldCount value={desc} max={REEL_DESCRIPTION_MAX} />
            </AppField>

            <AppField label="Mood" className="mb-[18px]">
              <TagPicker value={moods} onChange={setMoods} moodOptions={forCategory(((targetBrand?.category as Category | undefined) ?? category) || ctx.brand.category)} capMoods />
              <button type="button" disabled={suggesting} onClick={() => void suggestMoods(true)} className="mt-1 self-start px-0 py-[7px] text-[14px] text-ap-blue disabled:opacity-50">
                {suggesting ? "Suggesting…" : "Suggest moods"}
              </button>
              <small className="text-[12px] text-ap-muted">Up to 5 moods, plus any occasion, season or setting.</small>
              <MoodRequestBox />
            </AppField>

            <AppField label="Keywords" className="mb-[18px]">
              <div className="flex min-h-11 flex-wrap gap-1.5 rounded-[12px] border border-ap-hairline bg-ap-card p-[7px] focus-within:border-ap-blue focus-within:shadow-ap-focus">
                {tags.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1.5 rounded-lg bg-ap-panel py-1 pr-1.5 pl-2.5 text-[13px] font-medium">
                    {t}
                    <button type="button" aria-label={`Remove ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))} className="text-ap-muted"><X className="size-3.5" strokeWidth={2} /></button>
                  </span>
                ))}
                <input value={draft} onChange={(e) => onTagChange(e.target.value)} onPaste={(e) => { const text = e.clipboardData.getData("text"); if (/[,;\n]/.test(text)) { e.preventDefault(); addTag(draft + text); } }} onKeyDown={onTagKey} onBlur={() => draft && addTag(draft)} placeholder={tags.length ? "" : "Add keywords, separated by commas"} aria-label="Add a keyword" className="min-w-[140px] flex-1 px-1.5 py-1 outline-hidden" />
              </div>
              {suggestions.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <em className="mr-1 text-[12px] text-ap-muted not-italic">Suggested from your photos:</em>
                  {suggestions.map((s) => (
                    <Chip key={s} onClick={() => addTag(s)}>+ {s}</Chip>
                  ))}
                </div>
              )}
            </AppField>

            <AppField label="Thumbnail" className="mb-[18px]">
              <div className="flex items-center gap-3">
                <div className="size-16 shrink-0 overflow-hidden rounded bg-ap-media">{thumb && <img src={thumb} alt="Thumbnail preview" className="size-full object-cover" />}</div>
                {doc.frames.length > 1 && (
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Thumbnail photo">
                    {doc.frames.map((_, i) => (
                      <Chip key={i} data-tip="thumbPhoto" selected={thumbFrame === i} onClick={() => setThumbFrame(i)}>Photo <span className="studio-mono">{i + 1}</span></Chip>
                    ))}
                  </div>
                )}
              </div>
            </AppField>

            <div className="rounded-lg border border-ap-hairline p-4">
              <label className="flex cursor-pointer items-start gap-2.5 text-[14px] leading-[1.55]">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-[3px] size-[18px] shrink-0 accent-ap-blue" />
                <span>Permission to publish. I confirm {brandName} allows this reel to appear in the Directory.</span>
              </label>
              <button type="button" aria-expanded={terms} onClick={() => setTerms(!terms)} className="mt-1 ml-7 text-[13px] text-ap-blue">Read full terms</button>
              {terms && <p className="mt-2 ml-7 text-[13px] leading-relaxed text-ap-body">{permissionWording(brandName)}</p>}
              <div className="mt-3 grid gap-x-3.5 sm:grid-cols-2">
                <AppField label="Your full name" htmlFor="d-full" className="mb-0">
                  <AppInput id="d-full" value={fullName} onBlur={() => setTouchedName(true)} onChange={(e) => setFullName(e.target.value)} aria-invalid={touchedName && !nameOk} className={cn(touchedName && !nameOk && "border-destructive")} />
                  {touchedName && !nameOk && <small className="text-[12px] text-destructive">Type your first and last name to give permission.</small>}
                </AppField>
                <AppField label="Job title (optional)" htmlFor="d-title" className="mb-0"><AppInput id="d-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></AppField>
              </div>
              <p className="mt-2.5 text-[12px] text-ap-muted">Signed in as {ctx.email}. Typing your name counts as your signature.</p>
            </div>
          </fieldset>
        )}
      </section>

      <PublishToGravityPants projectId={doc.project.id} />

      {ctx.reel && <p className="mt-4 text-[13px] text-ap-muted">Status now: <AppTag>{ctx.reel.status === "in_review" ? "In review" : ctx.reel.status === "live" ? "Live in the Directory" : ctx.reel.status === "hidden" ? "Hidden" : "Private"}</AppTag></p>}
      {ctx.reel?.status === "live" && <p className="mt-3 text-[13px] text-ap-muted">Saving here updates the listing and thumbnail, not the live video. To replace it, export an MP4, then open <Link to="/app/account/directory" className="text-ap-blue underline">Directory settings</Link> and choose Submit latest export. The new video goes live after approval.</p>}

      {show && !canSubmit && !busy && !locked && <p className="mt-4 text-[13px] text-ap-muted">To use the {primary.label} button at the top, fill in the brand details and tick the permission box with your full name.</p>}
    </StudioPanel>
      }
    />
  );
}

function FieldCount({ value, max }: { value: string; max: number }) {
  return <small className={cn("block text-right text-[12px] nums", nearLimit(value.length, max) ? "text-ap-amber" : "text-ap-muted")}>{value.length} / {max}</small>;
}

function Notice({ children, action, tone }: { children: React.ReactNode; action: React.ReactNode; tone?: "amber" }) {
  return (
    <div className={cn("mb-[22px] flex flex-col gap-3.5 rounded-[14px] border px-4 py-3.5 text-[14px] leading-normal sm:flex-row sm:items-center", tone === "amber" ? "border-[#f3d9a4] bg-[#fff8eb] text-[#6b4a00]" : "border-ap-hairline bg-ap-card text-ap-body")}>
      <p className="flex-1">{children}</p>
      {action}
    </div>
  );
}
