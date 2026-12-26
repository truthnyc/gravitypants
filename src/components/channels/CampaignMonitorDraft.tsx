import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getCampaignMonitorClients, getCampaignMonitorLists, reviewCampaignMonitorDraft, createCampaignMonitorDraft, getCampaignMonitorDrafts } from "@/lib/campaign-monitor/channel.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { draftInput, type DraftReview } from "@/lib/campaign-monitor/draft";

export function CampaignMonitorDraft({ projectId, stamp, name, reelName, onClose }: { projectId: string; stamp: string; name: string; reelName: string; onClose: () => void }) {
  const ws = getWorkspaceId();
  const [clientId, setClientId] = useState(""), [listId, setListId] = useState("");
  const [subject, setSubject] = useState(reelName), [fromName, setFromName] = useState(""), [fromEmail, setFromEmail] = useState(""), [replyTo, setReplyTo] = useState("");
  const [body, setBody] = useState(""), [alt, setAlt] = useState(reelName), [address, setAddress] = useState("");
  const [review, setReview] = useState<DraftReview | null>(null), [share, setShare] = useState(false), [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; campaignId?: string; error?: string } | null>(null);
  const getClients = useServerFn(getCampaignMonitorClients), getLists = useServerFn(getCampaignMonitorLists);
  const prepare = useServerFn(reviewCampaignMonitorDraft), create = useServerFn(createCampaignMonitorDraft), qc = useQueryClient();
  const clients = useQuery({ queryKey: ["campaign-monitor-clients", ws], queryFn: () => getClients({ data: { workspaceId: ws } }), retry: false });
  const lists = useQuery({ queryKey: ["campaign-monitor-lists", ws, clientId], queryFn: () => getLists({ data: { workspaceId: ws, clientId } }), enabled: !!clientId, retry: false });
  const prep = useMutation({ mutationFn: prepare, retry: false, onSuccess: (v) => { setReview(v); setShare(false); setError(null); }, onError: (e) => setError(e.message) });
  const creation = useMutation({ mutationFn: create, retry: false, onSuccess: (r) => { setResult(r); void qc.invalidateQueries({ queryKey: ["campaign-monitor-drafts", ws, projectId] }); }, onError: (e) => { setResult({ ok: false, error: `${e.message} Check Campaign Monitor before creating another draft.` }); void qc.invalidateQueries({ queryKey: ["campaign-monitor-drafts", ws, projectId] }); } });
  const busy = prep.isPending || creation.isPending;
  const pick = (label: string, value: string, change: (v: string) => void, options: { id: string; name: string }[], disabled: boolean) => <div className="space-y-1"><span className="text-[13px]">{label}</span><Select value={value} onValueChange={change} disabled={disabled}><SelectTrigger aria-label={label} className="h-11"><SelectValue placeholder={`Choose ${label.toLowerCase()}`} /></SelectTrigger><SelectContent>{options.map((v) => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent></Select></div>;
  return <Dialog open onOpenChange={(value) => { if (!value && !busy) onClose(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-[560px]" onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}>
    <DialogHeader><DialogTitle>{result ? "Campaign Monitor draft result" : review ? "Review Campaign Monitor draft" : "Create Campaign Monitor draft"}</DialogTitle><DialogDescription>Use an exported GIF in an email draft. Review and send it yourself in Campaign Monitor.</DialogDescription></DialogHeader>
    {result ? <div className="space-y-3"><p role="status" className="text-[14px]">{result.ok ? "Email draft created in Campaign Monitor. Nothing was sent." : result.error}</p>{result.campaignId && <p className="break-all text-[12px] text-secondary-text">Campaign ID: {result.campaignId}</p>}<p className="text-[13px] text-secondary-text">Open the selected client account's draft campaigns in Campaign Monitor. Do not create another if this result is uncertain.</p><Button onClick={onClose}>Close</Button></div>
      : review ? <div className="space-y-4">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px]"><dt>Account</dt><dd className="break-words">{review.clientName}</dd><dt>List</dt><dd className="break-words">{review.listName} (draft only)</dd><dt>Subject</dt><dd className="break-words">{review.input.subject}</dd><dt>From</dt><dd className="break-words">{review.input.fromName} · {review.input.fromEmail}</dd><dt>Reply to</dt><dd className="break-words">{review.input.replyTo}</dd><dt>GIF</dt><dd className="break-all">{name}</dd></dl>
        <div className="space-y-3 rounded-sm border border-border p-4"><p className="whitespace-pre-wrap break-words text-[14px]">{review.input.body}</p><img src={review.imageUrl} alt={review.input.imageAlt} className="mx-auto max-h-64 max-w-full object-contain" /><p className="whitespace-pre-wrap text-[13px]">{review.input.mailingAddress}</p><p className="text-[13px] text-secondary-text">Unsubscribe (added by Campaign Monitor)</p></div>
        <label className="flex min-h-11 items-start gap-3 text-[13px]"><Checkbox className="mt-1 shrink-0" checked={share} onCheckedChange={(v) => setShare(v === true)} disabled={busy} /><span>I approve sharing this email content and GIF with Campaign Monitor. The email HTML will be available through a private, unlisted link for up to 10 minutes; anyone with that link can read it. No email will be sent.</span></label>
        <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => { setReview(null); setShare(false); }}>Back to edit</Button><Button disabled={!share || busy} onClick={() => creation.mutate({ data: { workspaceId: ws, draftId: review.id, approved: true, shareContent: true } })}>{busy ? "Creating draft…" : "Create email draft"}</Button></div>
      </div> : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); const parsed = draftInput.safeParse({ workspaceId: ws, projectId, stamp, name, clientId, listId, subject, fromName, fromEmail, replyTo, body, imageAlt: alt, mailingAddress: address }); if (!parsed.success) { setError("Choose an account and list, and fill in the subject, sender, reply-to, image description and mailing address."); return; } prep.mutate({ data: parsed.data }); }}>
        <p className="break-all text-[13px] text-secondary-text">GIF: {name}</p>
        {clients.isError ? <><p role="alert" className="text-[13px] text-destructive">{clients.error.message}</p><Button type="button" variant="outline" onClick={() => void clients.refetch()}>Retry accounts</Button></> : pick("Client account", clientId, (v) => { setClientId(v); setListId(""); }, clients.data ?? [], clients.isPending || busy)}
        {pick("Subscriber list", listId, setListId, lists.data ?? [], !clientId || lists.isFetching || busy)}
        {lists.isError && <><p role="alert" className="text-[13px] text-destructive">{lists.error.message}</p><Button type="button" variant="outline" onClick={() => void lists.refetch()}>Retry lists</Button></>}
        {clientId && lists.isSuccess && !lists.data.length && <p className="text-[13px] text-secondary-text">This account has no subscriber lists. Add one in Campaign Monitor first.</p>}
        <label className="block space-y-1 text-[13px]">Subject<Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} required disabled={busy} /></label>
        <label className="block space-y-1 text-[13px]">From name<Input value={fromName} onChange={(e) => setFromName(e.target.value)} maxLength={100} required disabled={busy} /></label>
        <label className="block space-y-1 text-[13px]">From email<Input type="email" value={fromEmail} onChange={(e) => setFromEmail(e.target.value)} required disabled={busy} /></label>
        <label className="block space-y-1 text-[13px]">Reply-to email<Input type="email" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} required disabled={busy} /></label>
        <label className="block space-y-1 text-[13px]">Email message<Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} disabled={busy} /></label>
        <label className="block space-y-1 text-[13px]">Image description<Input value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} required disabled={busy} /></label>
        <label className="block space-y-1 text-[13px]">Business mailing address<Textarea value={address} onChange={(e) => setAddress(e.target.value)} maxLength={500} required disabled={busy} /></label>
        <p className="text-[13px] text-secondary-text">The list is only associated with the draft. No subscribers are imported and no emails are sent.</p>
        {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button disabled={busy || !listId}>{busy ? "Preparing review…" : "Review draft"}</Button></div>
      </form>}
  </DialogContent></Dialog>;
}

export function CampaignMonitorDrafts({ ws, projectId }: { ws: string; projectId: string }) {
  const get = useServerFn(getCampaignMonitorDrafts);
  const q = useQuery({ queryKey: ["campaign-monitor-drafts", ws, projectId], queryFn: () => get({ data: { workspaceId: ws, projectId } }), retry: false });
  return <section><h2 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-secondary-text">Campaign Monitor drafts</h2>
    {q.isPending ? <p className="mt-1 text-[14px] text-secondary-text">Loading drafts…</p> : q.isError ? <><p role="alert" className="text-[13px]">Couldn't load drafts.</p><Button variant="outline" onClick={() => void q.refetch()}>Try again</Button></> : !q.data.length ? <p className="mt-1 text-[14px] text-secondary-text">None yet. Create a draft from an exported GIF.</p>
      : <ul className="mt-2 space-y-2">{q.data.map((v) => <li key={v.id} className="space-y-1 rounded-sm bg-card p-3 text-[13px] shadow-card"><p className="break-words font-medium">{v.subject}</p><p className="break-words">{v.clientName} · {v.listName}</p><p className="text-secondary-text">{v.status === "created" ? "Draft created — not sent" : v.status === "creating" ? "Creation pending — check Campaign Monitor before retrying" : "Creation uncertain — check Campaign Monitor before retrying"}</p>{v.campaignId && <p className="break-all text-[12px] text-secondary-text">Campaign ID: {v.campaignId}</p>}</li>)}</ul>}
  </section>;
}