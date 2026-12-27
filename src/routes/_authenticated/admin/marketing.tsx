import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BarChart3, RefreshCw, Copy, Download, Loader2, Mail, Pencil, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { PageTitle } from "@/components/admin/AdminShell";
import { OutreachReelEditor } from "@/components/admin/OutreachReelEditor";
import { MarketingEmailSend } from "@/components/admin/MarketingEmailSend";
import { MarketingTemplates } from "@/components/admin/MarketingTemplates";
import { FollowUpEmailPreview } from "@/components/admin/FollowUpEmailPreview";
import { canApproveFollowUpReview } from "@/components/admin/follow-up-review";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminMarketingSnapshot, adminDraftOutreach, adminDiagnoseMarketing, adminListOutreach, adminUpdateOutreach, adminSaveOutreachDraft, adminDeleteOutreach, adminGetOutreachSettings, adminSaveOutreachSettings, adminDraftFollowUp, adminSendFollowUp, adminSyncOutreachReplies, adminOutreachReelUrl, adminSaveBrandDescription } from "@/lib/stillframe/admin.functions";
import { canEditOutreach, followUpDue, RECIPIENT_TYPES, outreachInput, OUTREACH_LIMITS, OUTREACH_STATUSES, OUTREACH_STATUS_LABEL, type OutreachDraft, type OutreachDraftEdit, type OutreachInput, type OutreachStatus } from "@/lib/stillframe/marketing";
import { PUBLIC_CATEGORIES } from "@/lib/directory/directory";
import { ccError, splitCc, PREVIEW_MAX_BYTES, wordCount, type PreviewMedia } from "@/lib/stillframe/marketing-send";

export const Route = createFileRoute("/_authenticated/admin/marketing")({
  head: () => ({ meta: [
    { title: "Marketing Hub — Gravity Pants Admin" },
    { name: "description", content: "Private brand outreach drafts and marketing performance reviews." },
    { property: "og:title", content: "Marketing Hub — Gravity Pants Admin" },
    { property: "og:description", content: "Private brand outreach drafts and marketing performance reviews." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData({ queryKey: ["admin", "marketing", 30], queryFn: () => adminMarketingSnapshot({ data: { days: 30 } }), staleTime: 60000 }),
  component: MarketingHub,
});

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); toast.success("Copied"); } catch { toast.error("Couldn't copy. Select the text and copy it."); }
}
const errorMessage = (e: unknown) => e instanceof Error ? e.message : "Couldn't complete this request.";

function MarketingHub() {
  const [tab, setTab] = useState<"outreach" | "performance">("outreach");
  return <>
    <PageTitle title="Marketing Hub" />
    <div role="tablist" aria-label="Marketing views" className="mb-6 flex w-fit max-w-full gap-1 rounded-lg bg-control-fill p-1">
      <Button role="tab" aria-selected={tab === "outreach"} variant={tab === "outreach" ? "outline" : "ghost"} size="sm" onClick={() => setTab("outreach")}><Mail className="size-4" strokeWidth={1.7} />Brand outreach</Button>
      <Button role="tab" aria-selected={tab === "performance"} variant={tab === "performance" ? "outline" : "ghost"} size="sm" onClick={() => setTab("performance")}><BarChart3 className="size-4" strokeWidth={1.7} />Performance</Button>
    </div>
    <div hidden={tab !== "outreach"}><SenderDetails /><Outreach /><InvitedBrands /><MarketingTemplates /></div>
    <div hidden={tab !== "performance"}><Performance active={tab === "performance"} /></div>
  </>;
}

function Outreach() {
  const fn = useServerFn(adminDraftOutreach);
  const [input, setInput] = useState<OutreachInput>({ website: "", brand: "", contact: "", ccNames: [], notes: "", offer: "aimante_preview", hasPreview: false, recipientType: "brand", category: "" });
  const [media, setMedia] = useState<PreviewMedia | null>(null);
  const [mediaError, setMediaError] = useState("");
  const settingsFn = useServerFn(adminGetOutreachSettings);
  const settings = useQuery({ queryKey: ["admin", "outreach-settings"], queryFn: () => settingsFn() });
  const noSender = settings.isSuccess && !settings.data.senderName;
  const [draft, setDraft] = useState<OutreachDraft | null>(null);
  const [validation, setValidation] = useState("");
  const qc = useQueryClient();
  const mutation = useMutation({ mutationFn: (value: OutreachInput) => fn({ data: value }), onSuccess: (d) => { setDraft(d); void qc.invalidateQueries({ queryKey: ["admin", "outreach"] }); } });
  const saveFn = useServerFn(adminSaveOutreachDraft);
  const save = useMutation({ mutationFn: async (value: OutreachDraftEdit & { description: string }) => { const { description, ...rest } = value; await descFn({ data: { id: rest.id, description } }); return saveFn({ data: rest }); }, onSuccess: () => { toast.success("Invitation draft saved."); void qc.invalidateQueries({ queryKey: ["admin", "outreach"] }); } });
  const descFn = useServerFn(adminSaveBrandDescription);
  const set = (field: keyof OutreachInput, value: string) => setInput((old) => ({ ...old, [field]: value }));
  return <div className="grid min-w-0 gap-8 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
    <form className="space-y-5" onSubmit={(event) => {
      event.preventDefault(); const parsed = outreachInput.safeParse(input);
      if (!parsed.success) { setValidation(parsed.error.issues[0]?.message ?? "Check the brand details."); return; }
      setValidation(""); mutation.mutate({ ...parsed.data, hasPreview: !!media });
    }}>
      <h2 className="text-lg font-semibold">A personal invitation</h2>
      <label className="block text-sm font-medium">Brand name<Input className="mt-2 bg-card" value={input.brand} maxLength={100} required onChange={(e) => set("brand", e.target.value)} /></label>
      <label className="block text-sm font-medium">Website or Instagram URL<Input className="mt-2 bg-card" value={input.website} maxLength={500} required placeholder="https://" onChange={(e) => set("website", e.target.value)} /></label>
      <label className="block text-sm font-medium">Contact name <span className="font-normal text-secondary-text">· optional</span><Input className="mt-2 bg-card" value={input.contact} maxLength={100} onChange={(e) => set("contact", e.target.value)} /></label>
      <label className="block text-sm font-medium">Cc contact names · optional<Input aria-label="Cc contact names · optional" className="mt-2 bg-card" value={input.ccNames.join(",")} maxLength={504} onChange={(e) => setInput({ ...input, ccNames: e.target.value ? e.target.value.split(",") : [] })} /></label>
      <fieldset><legend className="mb-2 text-sm font-medium">Recipient type</legend><div className="space-y-2 text-sm">
        {RECIPIENT_TYPES.map((t) => <label key={t.id} className="flex items-center gap-2"><input type="radio" name="recipientType" checked={input.recipientType === t.id} onChange={() => set("recipientType", t.id)} />{t.label}</label>)}
      </div></fieldset>
      {input.recipientType !== "artist" && <label className="block text-sm font-medium">Aimanté category <span className="font-normal text-secondary-text">· names up to 3 live brands in it</span>
        <select className="mt-2 h-10 w-full rounded-[4px] border border-input bg-card px-3 text-sm" value={input.category} onChange={(e) => set("category", e.target.value)}>
          <option value="">Don't name other brands</option>
          {PUBLIC_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select></label>}
      <fieldset><legend className="mb-2 text-sm font-medium">Invitation</legend><div className="space-y-2 text-sm">
        <label className="flex items-center gap-2"><input type="radio" name="offer" checked={input.offer === "aimante_preview"} onChange={() => set("offer", "aimante_preview")} />Offer an Aimanté preview reel <span className="text-secondary-text">· Recommended</span></label>
        <label className="flex items-center gap-2"><input type="radio" name="offer" checked={input.offer === "try_app"} onChange={() => set("offer", "try_app")} />Try Gravity Pants</label>
      </div></fieldset>
      <label className="block text-sm font-medium">A work you liked <span className="font-normal text-secondary-text">· one line</span><Input className="mt-2 bg-card" value={input.notes} maxLength={200} placeholder="e.g. The light in the Casa Morandi series" onChange={(e) => set("notes", e.target.value)} /></label>
      <label className="block text-sm font-medium">Preview image or MP4 <span className="font-normal text-secondary-text">· GIF, PNG or JPEG, optional, up to 5 MB</span><Input type="file" accept="image/gif,image/png,image/jpeg,video/mp4" className="mt-2 bg-card" onChange={(e) => {
        const file = e.target.files?.[0]; setMedia(null); setMediaError("");
        if (!file) return;
        if (!["image/gif", "image/png", "image/jpeg", "video/mp4"].includes(file.type)) { setMediaError("Choose a GIF, PNG, JPEG or MP4."); return; }
        if (file.size > PREVIEW_MAX_BYTES) { setMediaError("That file is over 5 MB. Export a smaller one."); return; }
        const reader = new FileReader();
        reader.onload = () => { const data = String(reader.result).split(",")[1] ?? ""; setMedia({ name: file.name.replace(/["\\/\r\n]/g, "").slice(0, 120) || "preview", type: file.type as PreviewMedia["type"], data }); };
        reader.onerror = () => setMediaError("Couldn't read that file.");
        reader.readAsDataURL(file);
      }} /></label>
      {mediaError && <p role="alert" className="text-sm text-destructive">{mediaError}</p>}
      {noSender && <p role="alert" className="text-sm text-destructive">Add your sender name under Sender details first.</p>}
      {(validation || mutation.error) && <p role="alert" className="text-sm text-destructive">{validation || errorMessage(mutation.error)}</p>}
      <Button type="submit" disabled={mutation.isPending || noSender} className="w-full">{mutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" strokeWidth={1.7} />}{mutation.isPending ? "Reading & drafting…" : "Create invitation draft"}</Button>
      <p className="text-xs text-secondary-text">Website reading and AI use Lovable credits.</p>
    </form>
    <section className="min-w-0 border-t border-border pt-6 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0" aria-label="Invitation draft">
      {!draft ? <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-secondary-text"><Mail className="size-8" strokeWidth={1.7} /><h2 className="text-base font-medium">Your invitation draft</h2>{mutation.isPending && <p role="status" className="text-sm">Reading the brand’s website…</p>}</div> : <div className="space-y-5">
        <div><h2 className="text-lg font-semibold">Brand fit</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{draft.summary}</p><p className="mt-2 text-sm text-secondary-text">{draft.angle}</p><a href={draft.source} target="_blank" rel="noopener noreferrer" className="mt-2 block break-all text-xs text-link">Source: {draft.source}</a></div>
        <label className="block text-sm font-medium">Brand description (shown on their form)<Textarea aria-label="Brand description" className="mt-2 min-h-24 bg-card leading-relaxed" value={draft.brand_description ?? ""} maxLength={300} onChange={(e) => setDraft({ ...draft, brand_description: e.target.value })} /></label>
        <Counter value={(draft.brand_description ?? "").length} max={300} unit="characters" />
        <label className="block text-sm font-medium">Subject<Input aria-label="Draft subject" className="mt-2 bg-card" value={draft.subject} maxLength={200} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></label>
        <Counter value={draft.subject.length} max={OUTREACH_LIMITS.subjectChars} unit="characters" />
        <label className="block text-sm font-medium">Email draft<Textarea aria-label="Email draft" className="mt-2 min-h-72 bg-card leading-relaxed" value={draft.email} maxLength={5000} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></label>
        <Counter value={wordCount(draft.email)} max={OUTREACH_LIMITS.emailWords} unit="words" />
        <Button variant="plain" size="sm" onClick={() => copy(`Subject: ${draft.subject}\n\n${draft.email}`)}><Copy className="size-4" strokeWidth={1.7} />Copy email</Button>
        {draft.outreachId && <Button asChild variant="outline" size="sm"><Link to="/admin/onboarding" search={{ outreach: draft.outreachId }} data-cta="outreach-setup-brand">Set up brand on Aimanté<ArrowRight className="size-4" strokeWidth={1.7} /></Link></Button>}
        <MarketingEmailSend key={draft.readAt} subject={draft.subject} body={draft.email} brand={input.offer === "aimante_preview" ? "aimante" : "gravitypants"} outreachId={draft.outreachId ?? null} media={media} mergeDefaults={{ first_name: input.contact.trim().split(/\s+/)[0] ?? "", brand_name: input.brand.trim() }} />
        <label className="block text-sm font-medium">DM draft<Textarea aria-label="DM draft" className="mt-2 min-h-36 bg-card leading-relaxed" value={draft.dm} maxLength={1500} onChange={(e) => setDraft({ ...draft, dm: e.target.value })} /></label>
        <Counter value={wordCount(draft.dm)} max={OUTREACH_LIMITS.dmWords} unit="words" />
        <div className="flex flex-wrap gap-2"><Button variant="plain" size="sm" onClick={() => copy(draft.dm)}><Copy className="size-4" strokeWidth={1.7} />Copy DM</Button><Button variant="outline" size="sm" onClick={() => download("brand-invitation.txt", `Source: ${draft.source}\n\nSubject: ${draft.subject}\n\n${draft.email}\n\nDM\n${draft.dm}`)}><Download className="size-4" strokeWidth={1.7} />Download draft</Button>{draft.outreachId && <Button size="sm" disabled={save.isPending} onClick={() => { if (draft.outreachId) save.mutate({ id: draft.outreachId, subject: draft.subject, email: draft.email, dm: draft.dm, description: (draft.brand_description ?? "").trim() }); }}>{save.isPending && <Loader2 className="size-4 animate-spin" />}Save draft</Button>}</div>
        {save.error && <p role="alert" className="text-sm text-destructive">{errorMessage(save.error)}</p>}
      </div>}
    </section>
  </div>;
}

function Counter({ value, max, unit }: { value: number; max: number; unit: string }) {
  return <p className={`-mt-3 text-xs tabular-nums ${value > max ? "text-warning-text" : "text-secondary-text"}`}>{value} / {max} {unit}</p>;
}

function SenderDetails() {
  const getFn = useServerFn(adminGetOutreachSettings), saveFn = useServerFn(adminSaveOutreachSettings);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "outreach-settings"], queryFn: () => getFn() });
  const [form, setForm] = useState<{ senderName: string; mailingAddress: string } | null>(null);
  const value = form ?? q.data ?? { senderName: "", mailingAddress: "" };
  const save = useMutation({ mutationFn: () => saveFn({ data: value }), onSuccess: (d) => { qc.setQueryData(["admin", "outreach-settings"], d); setForm(null); toast.success("Sender details saved."); }, onError: (e) => toast.error(errorMessage(e)) });
  const missing = q.isSuccess && (!q.data.senderName || !q.data.mailingAddress);
  return <details open={missing || undefined} className="mb-8 rounded border border-border bg-card p-4">
    <summary className="cursor-pointer text-sm font-medium">Sender details{q.data?.senderName ? <span className="font-normal text-secondary-text"> · {q.data.senderName}</span> : <span className="font-normal text-destructive"> · needed before drafting</span>}</summary>
    <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <label className="block text-sm font-medium">Your name<Input className="mt-2" value={value.senderName} maxLength={80} placeholder="e.g. Maya Chen" onChange={(e) => setForm({ ...value, senderName: e.target.value })} /><span className="mt-1 block text-xs font-normal text-secondary-text">Emails come from “{(value.senderName.trim().split(/\s+/)[0] || "Name")} from Aimanté” and are signed with your first name.</span></label>
      <label className="block text-sm font-medium">Business mailing address<Textarea className="mt-2 min-h-20" value={value.mailingAddress} maxLength={300} onChange={(e) => setForm({ ...value, mailingAddress: e.target.value })} /><span className="mt-1 block text-xs font-normal text-secondary-text">Shown with a “no thanks” opt-out line unless Known contact is checked for that email.</span></label>
      <div><Button type="submit" size="sm" disabled={save.isPending || !form}>{save.isPending && <Loader2 className="size-4 animate-spin" />}Save sender details</Button></div>
    </form>
  </details>;
}

function FollowUpDialog({ row, onClose }: { row: { id: string; brand: string; offer: string }; onClose: () => void }) {
  const draftFn = useServerFn(adminDraftFollowUp), sendFn = useServerFn(adminSendFollowUp);
  const qc = useQueryClient();
  const [requestId] = useState(() => crypto.randomUUID());
  const draft = useQuery({ queryKey: ["admin", "followup", "sent-invitation", row.id], queryFn: () => draftFn({ data: { id: row.id } }), retry: false, staleTime: Infinity });
  const [body, setBody] = useState<string | null>(null);
  const text = body ?? draft.data?.body ?? "";
  const [cc, setCc] = useState<string | null>(null);
  const [knownContact, setKnownContact] = useState<boolean | null>(null);
  const [includePreview, setIncludePreview] = useState<boolean | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [reviewReady, setReviewReady] = useState(false);
  const ccText = cc ?? draft.data?.cc.join(", ") ?? "";
  const known = knownContact ?? draft.data?.knownContact ?? false;
  const addresses = splitCc(ccText);
  const invalidCc = ccError(addresses, draft.data?.to ?? "");
  const send = useMutation({ mutationFn: () => sendFn({ data: { id: row.id, requestId, body: text, cc: addresses, knownContact: known, includePreview: includePreview ?? draft.data?.hasPreview ?? false, approved: true } }), onSuccess: (r) => { toast[r.status === "sent" ? "success" : "error"](r.message); void qc.invalidateQueries({ queryKey: ["admin", "outreach"] }); onClose(); }, onError: (e) => toast.error(errorMessage(e)) });
  return <Dialog open onOpenChange={(open) => { if (!open && !send.isPending) onClose(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg sm:max-w-2xl">
      <DialogHeader className="pr-6"><DialogTitle>{reviewing ? `Review email to ${row.brand}` : `Follow up with ${row.brand}`}</DialogTitle><DialogDescription>Sends one reply in the same Gmail conversation. You can only follow up once.</DialogDescription></DialogHeader>
      {reviewing && draft.data ? <FollowUpEmailPreview id={row.id} brand={row.offer === "aimante_preview" ? "aimante" : "gravitypants"} to={draft.data.to} cc={addresses} subject={draft.data.subject} body={text} knownContact={known} includePreview={includePreview ?? draft.data.hasPreview} onReady={setReviewReady} /> : draft.isPending ? <p role="status" className="text-sm text-secondary-text">Drafting…</p> : draft.error ? <p role="alert" className="text-sm text-destructive">{errorMessage(draft.error)}</p> : <div className="space-y-3">
        <p className="break-all text-sm"><span className="font-medium">To:</span> {draft.data?.to}</p>
        <label className="block text-sm font-medium">Cc · optional<Input aria-label="Follow-up Cc · optional" className="mt-2" value={ccText} maxLength={1280} disabled={send.isPending} onChange={(e) => setCc(e.target.value)} /></label>
        {invalidCc && <p role="alert" className="text-sm text-destructive">{invalidCc}</p>}
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={known} disabled={send.isPending} onCheckedChange={(checked) => setKnownContact(checked === true)} />Known contact</label>
        {draft.data?.hasPreview && <label className="flex items-center gap-2 text-sm"><Checkbox checked={includePreview ?? true} disabled={send.isPending} onCheckedChange={(checked) => setIncludePreview(checked === true)} />Include original reel</label>}
        <p className="text-sm font-medium">{draft.data?.subject}</p>
        <Textarea aria-label="Follow-up draft" className="min-h-32 leading-relaxed" value={text} maxLength={1500} onChange={(e) => setBody(e.target.value)} />
        <p className={`text-xs tabular-nums ${wordCount(text) > OUTREACH_LIMITS.followUpWords ? "text-warning-text" : "text-secondary-text"}`}>{wordCount(text)} / {OUTREACH_LIMITS.followUpWords} words</p>
      </div>}
      <DialogFooter className="gap-2"><Button variant="outline" disabled={send.isPending} onClick={onClose}>Cancel</Button>{reviewing ? <><Button variant="outline" disabled={send.isPending} onClick={() => setReviewing(false)}>Back to edit</Button><Button disabled={!canApproveFollowUpReview({ reviewing, previewReady: reviewReady, sending: send.isPending, body: text, ccError: invalidCc })} onClick={() => send.mutate()}>{send.isPending && <Loader2 className="size-4 animate-spin" />}{send.isPending ? "Sending…" : "Approve & send"}</Button></> : <Button disabled={!draft.data || !text.trim() || !!invalidCc} onClick={() => setReviewing(true)}>Preview email</Button>}</DialogFooter>
    </DialogContent>
  </Dialog>;
}

type EditableOutreachRow = { id: string; brand: string; status: OutreachStatus; sent_at: string | null; draft_subject: string | null; draft_email: string | null; draft_dm: string | null };

function OutreachDraftDialog({ row, onClose }: { row: EditableOutreachRow; onClose: () => void }) {
  const saveFn = useServerFn(adminSaveOutreachDraft);
  const qc = useQueryClient();
  const [form, setForm] = useState({ subject: row.draft_subject ?? "", email: row.draft_email ?? "", dm: row.draft_dm ?? "" });
  const save = useMutation({ mutationFn: () => saveFn({ data: { id: row.id, ...form } }), onSuccess: async () => {
    toast.success("Invitation draft saved.");
    await qc.invalidateQueries({ queryKey: ["admin", "outreach"] });
    onClose();
  } });
  return <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) onClose(); }}>
    <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg sm:max-w-2xl">
      <DialogHeader><DialogTitle>Edit invitation for {row.brand}</DialogTitle><DialogDescription>Save changes to this unsent draft. Sending still requires final approval.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
        <div><label className="block text-sm font-medium">Subject<Input aria-label="Saved draft subject" className="mt-2" value={form.subject} maxLength={200} required onChange={(e) => setForm({ ...form, subject: e.target.value })} /></label><div className="mt-2"><Counter value={form.subject.length} max={OUTREACH_LIMITS.subjectChars} unit="characters" /></div></div>
        <div><label className="block text-sm font-medium">Email draft<Textarea aria-label="Saved email draft" className="mt-2 min-h-64 leading-relaxed" value={form.email} maxLength={5000} required onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><div className="mt-2"><Counter value={wordCount(form.email)} max={OUTREACH_LIMITS.emailWords} unit="words" /></div></div>
        <div><label className="block text-sm font-medium">DM draft<Textarea aria-label="Saved DM draft" className="mt-2 min-h-28 leading-relaxed" value={form.dm} maxLength={1500} required onChange={(e) => setForm({ ...form, dm: e.target.value })} /></label><div className="mt-2"><Counter value={wordCount(form.dm)} max={OUTREACH_LIMITS.dmWords} unit="words" /></div></div>
        {save.error && <p role="alert" className="text-sm text-destructive">{errorMessage(save.error)}</p>}
        <DialogFooter className="gap-2"><Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending && <Loader2 className="size-4 animate-spin" />}Save draft</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

function InvitedBrands() {
  const list = useServerFn(adminListOutreach), update = useServerFn(adminUpdateOutreach);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "outreach"], queryFn: () => list() });
  const m = useMutation({ mutationFn: (v: { id: string; status: OutreachStatus }) => update({ data: v }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "outreach"] }), onError: () => toast.error("Couldn't update. Try again.") });
  const removeFn = useServerFn(adminDeleteOutreach);
  const remove = useMutation({ mutationFn: (id: string) => removeFn({ data: { id } }), onSuccess: () => { toast.success("Invitation deleted."); return qc.invalidateQueries({ queryKey: ["admin", "outreach"] }); }, onError: () => toast.error("Couldn't delete. Try again.") });
  const rows = q.data ?? [];
  const reelFn = useServerFn(adminOutreachReelUrl);
  const viewReel = async (id: string) => {
    const w = window.open("", "_blank");
    try { const { url } = await reelFn({ data: { id } }); if (w) w.location.href = url; else window.location.href = url; }
    catch { w?.close(); toast.error("Couldn't open this reel."); }
  };
  const syncFn = useServerFn(adminSyncOutreachReplies);
  const sync = useMutation({ mutationFn: () => syncFn(), onSuccess: (r) => { if (r.replied) toast.success(`${r.replied} new ${r.replied === 1 ? "reply" : "replies"} found.`); return qc.invalidateQueries({ queryKey: ["admin", "outreach"] }); }, onError: () => toast.error("Couldn't check Gmail for replies.") });
  const synced = useRef(false);
  useEffect(() => { if (q.data && !synced.current) { synced.current = true; sync.mutate(); } }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const sent = rows.filter((r) => r.sent_at), pct = (n: number) => sent.length ? `${Math.round((n / sent.length) * 100)}%` : "–";
  const nOpened = sent.filter((r) => r.opened_at).length, nClicked = sent.filter((r) => r.clicked_at).length, nReplied = sent.filter((r) => r.replied_at || ["replied", "accepted", "declined", "onboarded"].includes(r.status)).length;
  const reelEditTrigger = useRef<HTMLButtonElement | null>(null);
  const [reelEditing, setReelEditing] = useState<{ id: string; brand: string } | null>(null);
  const [followUp, setFollowUp] = useState<{ id: string; brand: string; offer: string } | null>(null);
  const [editing, setEditing] = useState<EditableOutreachRow | null>(null);
  return <section className="mt-10 border-t border-border pt-6" aria-label="Invited brands">
    {reelEditing && <OutreachReelEditor id={reelEditing.id} brand={reelEditing.brand} onReturnFocus={() => reelEditTrigger.current?.focus()} onClose={() => setReelEditing(null)} />}
    {followUp && <FollowUpDialog row={followUp} onClose={() => setFollowUp(null)} />}
    {editing && <OutreachDraftDialog row={editing} onClose={() => setEditing(null)} />}
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Invited brands <span className="text-sm font-normal tabular-nums text-secondary-text">{sent.length} sent · {rows.filter((r) => r.link_clicked_at).length} clicked · {rows.filter((r) => r.applied_at).length} applied</span></h2><Button variant="outline" size="sm" disabled={sync.isPending} onClick={() => sync.mutate()}><RefreshCw className={`size-4 ${sync.isPending ? "animate-spin" : ""}`} strokeWidth={1.7} />{sync.isPending ? "Checking…" : "Check replies"}</Button></div>
    {sent.length > 0 && <div className="mb-4 grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-4">{([["Sent", String(sent.length)], ["Opened", `${nOpened} · ${pct(nOpened)}`], ["Clicked", `${nClicked} · ${pct(nClicked)}`], ["Replied", `${nReplied} · ${pct(nReplied)}`]] as const).map(([l, v]) => <div key={l}><p className="text-xs text-secondary-text">{l}</p><p className="mt-1 text-xl font-semibold tabular-nums">{v}</p></div>)}</div>}
    {q.isLoading ? <p className="text-sm text-secondary-text">Loading…</p> : !rows.length ? <p className="text-sm text-secondary-text">Brands you draft invitations for appear here.</p> :
    <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="text-left text-secondary-text"><th className="py-2 font-medium">Brand</th><th className="font-medium">Invitation</th><th className="font-medium">Drafted</th><th className="font-medium">Activity</th><th className="font-medium">Response</th><th className="font-medium">Reel</th><th className="font-medium">Status</th><th /></tr></thead><tbody>
      {rows.map((r) => <tr key={r.id} className="border-t border-border">
        <td className="py-2"><div className="font-medium">{r.brand}</div><a href={r.website} target="_blank" rel="noopener noreferrer" className="break-all text-xs text-link">{r.website.replace(/^https:\/\//, "")}</a></td>
        <td>{r.offer === "aimante_preview" ? "Aimanté preview" : "Try Gravity Pants"}{r.sent_to && <div className="mt-1 break-all text-xs text-secondary-text">{r.sent_to}</div>}{!!r.sent_cc.length && <div className="break-all text-xs text-secondary-text">Cc: {r.sent_cc.join(", ")}</div>}</td>
        <td className="tabular-nums">{new Date(r.created_at).toLocaleDateString()}</td>
        <td className="text-xs tabular-nums text-secondary-text">{!r.sent_at ? "Not sent" : <div className="space-y-0.5"><div>Sent {shortDate(r.sent_at)}</div>{r.opened_at ? <div className="text-foreground">Opened {r.open_count > 1 ? `${r.open_count}×` : shortDate(r.opened_at)}</div> : <div>Not opened</div>}{r.clicked_at && <div className="text-foreground">Clicked {r.click_count > 1 ? `${r.click_count}×` : shortDate(r.clicked_at)}</div>}{r.replied_at && <div className="font-medium text-foreground">Replied {shortDate(r.replied_at)}</div>}</div>}</td>
        <td className="text-xs tabular-nums text-secondary-text">{r.applied_at ? <span className="font-medium text-foreground">Applied {shortDate(r.applied_at)}</span> : r.link_clicked_at ? <span className="text-foreground">Clicked {shortDate(r.link_clicked_at)}</span> : "—"}{r.invite_token && <a className="mt-1 block text-link hover:underline" href={`https://aimante.co/join?invite=${r.invite_token}&test=1#apply`} target="_blank" rel="noopener noreferrer">Preview invite page</a>}</td>
        <td className="text-xs tabular-nums text-secondary-text">{r.preview_path ? <div className="space-y-1">{r.approved_at ? <div className="font-medium text-foreground">Approved {shortDate(r.approved_at)}</div> : <div>Awaiting approval</div>}<Button variant="outline" size="sm" onClick={() => void viewReel(r.id)}>View</Button><Button variant="outline" size="sm" onClick={(e) => { reelEditTrigger.current = e.currentTarget; setReelEditing({ id: r.id, brand: r.brand }); }}>Edit reel</Button></div> : "—"}</td>
        <td><select aria-label={`Status for ${r.brand}`} className="h-8 rounded border border-border bg-card px-2" value={r.status} disabled={m.isPending} onChange={(e) => m.mutate({ id: r.id, status: e.target.value as OutreachStatus })}>{OUTREACH_STATUSES.map((st) => <option key={st} value={st}>{OUTREACH_STATUS_LABEL[st]}</option>)}</select></td>
        <td className="whitespace-nowrap text-right">{canEditOutreach(r) && <Button variant="outline" size="sm" className="mr-3" onClick={() => setEditing(r)}><Pencil className="size-4" strokeWidth={1.7} />Edit draft</Button>}{followUpDue(r) && <Button variant="outline" size="sm" className="mr-3" onClick={() => setFollowUp(r)}>Draft follow-up</Button>}{r.follow_up_sent_at && <span className="mr-3 text-xs text-secondary-text">Followed up</span>}{r.status === "onboarded" && r.brand_slug ? <a className="text-link" href={`https://aimante.co/b/${r.brand_slug}`} target="_blank" rel="noopener noreferrer">View page</a> : <Link className="text-link" to="/admin/onboarding" search={{ outreach: r.id }}>Set up on Aimanté</Link>}<Button variant="ghost" size="sm" className="ml-2" aria-label={`Delete invitation for ${r.brand}`} disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete the invitation for ${r.brand}? This can't be undone.`)) remove.mutate(r.id); }}><Trash2 className="size-4" strokeWidth={1.7} /></Button></td>
      </tr>)}
    </tbody></table></div>}
  </section>;
}

function Performance({ active }: { active: boolean }) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const snapshotFn = useServerFn(adminMarketingSnapshot), diagnoseFn = useServerFn(adminDiagnoseMarketing);
  const query = useQuery({ queryKey: ["admin", "marketing", days], queryFn: () => snapshotFn({ data: { days } }), enabled: active, staleTime: 60000 });
  const review = useMutation({ mutationFn: (period: 7 | 30 | 90) => diagnoseFn({ data: { days: period } }) });
  const data = query.data;
  const diagnosis = review.variables === days ? review.data?.diagnosis : undefined;
  return <section className="space-y-6" aria-label="Marketing performance">
    <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex gap-1 rounded-lg bg-control-fill p-1" aria-label="Reporting period">{([7, 30, 90] as const).map((n) => <Button key={n} size="sm" variant={days === n ? "outline" : "ghost"} aria-pressed={days === n} onClick={() => setDays(n)}>{n} days</Button>)}</div><Button disabled={!data || review.isPending} onClick={() => review.mutate(days)}>{review.isPending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" strokeWidth={1.7} />}{review.isPending ? "Reviewing…" : "Review performance"}</Button></div>
    {query.error && <p role="alert" className="text-sm text-destructive">{errorMessage(query.error)}</p>}
    {!data && !query.error && <p role="status" className="text-sm text-secondary-text">Loading marketing figures…</p>}
    {data && <>
      <p className="text-xs text-secondary-text tabular-nums">{data.from} – {data.to} · UTC</p>
      <div className="grid grid-cols-2 gap-5 border-y border-border py-5 lg:grid-cols-4">{([["Tracked visitors", data.funnel.visitors], ["New signups", data.funnel.signups], ["Signups with an export", data.funnel.exported], ["Signups now on paid plans", data.funnel.paid]] as const).map(([label, value]) => <div key={label}><p className="text-xs text-secondary-text">{label}</p><p className="mt-2 text-3xl font-semibold tabular-nums">{value.toLocaleString()}</p></div>)}</div>
      <p className="text-xs leading-relaxed text-secondary-text">Visitors are browser IDs, not verified people, and may include Aimanté and preview visits. Signups belong to this date range; their export and paid outcomes are current, not necessarily within the range. These figures do not establish a visitor-to-signup conversion rate.</p>
      <h2 className="text-lg font-semibold">Signup sources</h2>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-secondary-text"><tr className="border-b border-border">{["Source", "Campaign", "Signups", "Now paid"].map((label) => <th key={label} className="px-2 py-3 font-medium">{label}</th>)}</tr></thead><tbody>{data.sources.map((source) => <tr key={`${source.source}|${source.campaign}`} className="border-b border-border"><td className="break-all px-2 py-3">{source.source}</td><td className="break-all px-2 py-3">{source.campaign}</td><td className="px-2 py-3 tabular-nums">{source.signups}</td><td className="px-2 py-3 tabular-nums">{source.paid}</td></tr>)}{!data.sources.length && <tr><td colSpan={4} className="py-6 text-secondary-text">No signups recorded in this period.</td></tr>}</tbody></table></div>
    </>}
    {review.error && <p role="alert" className="text-sm text-destructive">{errorMessage(review.error)}</p>}
    {diagnosis && <section aria-label="Performance review" className="border-t border-border pt-6"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Priority experiments</h2><Button variant="outline" size="sm" onClick={() => download("marketing-review.txt", `${diagnosis.summary}\n\n${diagnosis.actions.map((a, i) => `${i + 1}. ${a.title}\nEvidence: ${a.evidence}\nExperiment: ${a.experiment}\nMeasure: ${a.measure}`).join("\n\n")}`)}><Download className="size-4" strokeWidth={1.7} />Download review</Button></div><p className="mb-5 text-sm leading-relaxed">{diagnosis.summary}</p><div className="space-y-6">{diagnosis.actions.map((action, i) => <article key={action.title} className="border-l-2 border-primary pl-4"><h3 className="font-semibold"><span className="mr-2 text-primary tabular-nums">{i + 1}.</span>{action.title}</h3><p className="mt-2 text-sm text-secondary-text">{action.evidence}</p><p className="mt-2 text-sm leading-relaxed">{action.experiment}</p><p className="mt-2 text-sm"><span className="font-medium">Measure: </span>{action.measure}</p></article>)}</div><p className="mt-5 text-xs text-secondary-text">Proposed experiments · No website changes, messages or spending have been carried out.</p></section>}
  </section>;
}