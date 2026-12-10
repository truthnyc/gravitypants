import { useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminGetOutreachSettings, adminMarketingSender, adminSendMarketingEmail, adminSendTestEmail } from "@/lib/stillframe/admin.functions";
import { customHtmlParts, marketingEmailHtml, marketingSendInput, senderDisplay, type EmailBrand, type MarketingSendInput, type PreviewMedia } from "@/lib/stillframe/marketing-send";
import { Checkbox } from "@/components/ui/checkbox";
import { ccError, splitCc } from "@/lib/stillframe/marketing-send";
import { MarketingCampaignSend } from "./MarketingCampaignSend";
import { EmailPreviewFrames } from "./EmailPreviewFrames";
import { MarketingHtmlEditor, useHtmlContent, type HtmlContent } from "./MarketingHtmlEditor";
import type { MergeValues } from "@/lib/stillframe/marketing-html";

export function MarketingEmailSend({ subject, body, brand = "gravitypants", outreachId, media, mergeDefaults = {} }: { subject: string; body: string; brand?: EmailBrand; outreachId?: string | null; media?: PreviewMedia | null; mergeDefaults?: MergeValues }) {
  const settingsFn = useServerFn(adminGetOutreachSettings);
  const settings = useQuery({ queryKey: ["admin", "outreach-settings"], queryFn: () => settingsFn() });
  const [cc, setCc] = useState("");
  const [knownContact, setKnownContact] = useState(false);
  const ready = !!settings.data?.senderName && (knownContact || !!settings.data?.mailingAddress);
  const previewSrc = media?.type.startsWith("image/") ? `data:${media.type};base64,${media.data}` : undefined;
  const htmlOpts = { knownContact, ...(previewSrc ? { previewSrc } : {}), mailingAddress: settings.data?.mailingAddress ?? "" };
  const [content, setContent] = useState<HtmlContent>({ kind: "standard", raw: "", templateId: "", values: mergeDefaults });
  const values = { ...content.values, sender_name: content.values.sender_name ?? settings.data?.senderName ?? "" };
  const custom = useHtmlContent({ ...content, values });
  const isCustom = content.kind !== "standard";
  const customBlocked = isCustom && (!custom.html || custom.errors.length > 0 || custom.unfilled.length > 0);
  const previewFor = (knownContactValue: boolean) => {
    if (!isCustom) return marketingEmailHtml(body, brand, subject, { ...htmlOpts, knownContact: knownContactValue });
    if (!custom.html) return "";
    try { return customHtmlParts(custom.html, subject, knownContactValue, { mailingAddress: settings.data?.mailingAddress ?? "" }).html; } catch { return ""; }
  };
  const testFn = useServerFn(adminSendTestEmail);
  const [testOpen, setTestOpen] = useState(false);
  const testRequest = useRef<string | null>(null);
  const testing = useMutation({ mutationFn: () => {
    if (!testRequest.current) testRequest.current = crypto.randomUUID();
    return testFn({ data: { requestId: testRequest.current, subject, body, ...(isCustom && custom.html ? { html: custom.html } : {}), brand, approved: true } });
  }, retry: false, onSettled: () => { setTestOpen(false); testRequest.current = null; } });
  const [provider, setProvider] = useState<"gmail" | "campaign-monitor">("gmail");
  const senderFn = useServerFn(adminMarketingSender);
  const sendFn = useServerFn(adminSendMarketingEmail);
  const sender = useQuery({ queryKey: ["admin", "marketing-sender"], queryFn: () => senderFn(), retry: false, staleTime: 60000 });
  const [to, setTo] = useState("");
  const [approval, setApproval] = useState<MarketingSendInput | null>(null);
  const [error, setError] = useState("");
  const requestId = useRef<string | null>(null);
  const sending = useMutation({ mutationFn: (input: MarketingSendInput) => sendFn({ data: input }), retry: false,
    onSuccess: () => setApproval(null), onError: () => setApproval(null),
  });
  const attempted = sending.isPending || sending.isSuccess || sending.isError;
  return <div className="space-y-3 border-y border-border py-4">
    <MarketingHtmlEditor value={content} onChange={setContent} disabled={sending.isPending} />
    <p className="text-xs text-secondary-text">Gmail is for personal one-to-one introductions. Campaign Monitor is for list sends, with unsubscribe and tracking.</p>
    <div role="tablist" aria-label="Email delivery" className="flex w-fit max-w-full gap-1 rounded-lg bg-control-fill p-1">
      <Button role="tab" aria-selected={provider === "gmail"} variant={provider === "gmail" ? "outline" : "ghost"} size="sm" disabled={sending.isPending} onClick={() => setProvider("gmail")}>Gmail</Button>
      <Button role="tab" aria-selected={provider === "campaign-monitor"} variant={provider === "campaign-monitor" ? "outline" : "ghost"} size="sm" disabled={sending.isPending} onClick={() => setProvider("campaign-monitor")}>Campaign Monitor</Button>
    </div>
    <div hidden={provider !== "campaign-monitor"}><MarketingCampaignSend subject={subject} body={body} html={isCustom ? custom.html : null} usedFields={custom.used} blocked={customBlocked} /></div>
    <div hidden={provider !== "gmail"} className="space-y-3">
    <label className="block text-sm font-medium">To<Input type="email" className="mt-2 bg-card" value={to} maxLength={254} disabled={attempted} onChange={(e) => setTo(e.target.value)} /></label>
    <label className="block text-sm font-medium">Cc · optional<Input aria-label="Cc · optional" className="mt-2 bg-card" value={cc} maxLength={1280} disabled={attempted} onChange={(e) => setCc(e.target.value)} /></label>
    <label className="flex items-center gap-2 text-sm"><Checkbox checked={knownContact} disabled={attempted} onCheckedChange={(checked) => setKnownContact(checked === true)} />Known contact</label>
    {sender.data && <p className="break-all text-xs text-secondary-text">From: {settings.data?.senderName ? `${senderDisplay(settings.data.senderName, brand)} ` : ""}&lt;{sender.data.email}&gt;</p>}
    {settings.data && !ready && <p role="alert" className="text-sm text-destructive">Add your sender name and business mailing address under Sender details before sending.</p>}
    {media && <p className="text-xs text-secondary-text">Attached: {media.name}{media.type === "video/mp4" ? " (as a file; video can\u2019t play inside emails)" : ""}</p>}
    {sender.isPending && <p role="status" className="text-xs text-secondary-text">Checking Gmail…</p>}
    {sender.error && <div role="alert" className="space-y-2 text-sm text-destructive"><p>{sender.error instanceof Error ? sender.error.message : "Couldn't check Gmail."}</p><Button size="sm" variant="outline" disabled={sender.isFetching} onClick={() => void sender.refetch()}>Check Gmail again</Button></div>}
    <details className="text-sm" open={isCustom}><summary className="cursor-pointer text-secondary-text">Preview styled email</summary><div className="mt-2"><EmailPreviewFrames html={previewFor(knownContact)} title="Styled email preview" /></div></details>
    <div className="flex flex-wrap items-center gap-2">
    <Button variant="ghost" disabled={!sender.data || !!sender.error || testing.isPending || customBlocked || !settings.data?.senderName || !settings.data?.mailingAddress} onClick={() => { testing.reset(); setTestOpen(true); }}><Send className="size-4" strokeWidth={1.7} />Send test to me</Button>
    <Button variant="outline" disabled={!sender.data || !!sender.error || attempted || !ready || customBlocked} onClick={() => {
      if (!requestId.current) requestId.current = crypto.randomUUID();
      const addresses = splitCc(cc);
      const invalidCc = ccError(addresses, to);
      if (invalidCc) { setError(invalidCc); return; }
      const parsed = marketingSendInput.safeParse({ requestId: requestId.current, cc: addresses, knownContact, to, subject, body, ...(isCustom && custom.html ? { html: custom.html } : {}), brand, ...(outreachId ? { outreachId } : {}), ...(media ? { media } : {}), approved: true });
      if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check the recipient and email."); return; }
      setError(""); setApproval(parsed.data);
    }}><Send className="size-4" strokeWidth={1.7} />Review & send email</Button>
    </div>
    {testing.data && <p role="status" className="text-sm">Test: {testing.data.message}</p>}
    {testing.error && <p role="alert" className="text-sm text-destructive">{testing.error instanceof Error ? testing.error.message : "The test could not be sent."}</p>}
    <Dialog open={testOpen} onOpenChange={(open) => { if (!open && !testing.isPending) setTestOpen(false); }}>
      <DialogContent className="rounded-lg">
        <DialogHeader><DialogTitle>Send a test to yourself</DialogTitle><DialogDescription>One test email goes only to your own staff address, with [TEST] in the subject. It is recorded, and no brand is emailed.</DialogDescription></DialogHeader>
        <p className="break-words text-sm font-medium">[TEST] {subject}</p>
        <DialogFooter className="gap-2"><Button variant="outline" disabled={testing.isPending} onClick={() => setTestOpen(false)}>Cancel</Button><Button disabled={testing.isPending} onClick={() => testing.mutate()}>{testing.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" strokeWidth={1.7} />}{testing.isPending ? "Sending…" : "Approve & send test"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {sending.data && <p role="status" className="flex items-start gap-2 text-sm">{sending.data.status === "sent" && <Check className="size-4 shrink-0" strokeWidth={1.7} />}{sending.data.message}</p>}
    {sending.error && <p role="alert" className="text-sm text-destructive">{sending.error instanceof Error ? sending.error.message : "Sending could not be confirmed. Check Gmail Sent before sending again."}</p>}
    <Dialog open={!!approval} onOpenChange={(open) => { if (!open && !sending.isPending) setApproval(null); }}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg" onEscapeKeyDown={(e) => { if (sending.isPending) e.preventDefault(); }} onPointerDownOutside={(e) => { if (sending.isPending) e.preventDefault(); }}>
        <DialogHeader><DialogTitle>Approve this email</DialogTitle><DialogDescription>This sends one real email from your connected Gmail account.</DialogDescription></DialogHeader>
        {approval && <div className="space-y-3 text-sm"><p className="break-all"><span className="font-medium">From:</span> {sender.data?.email}</p><p className="break-all"><span className="font-medium">To:</span> {approval.to}</p>{!!approval.cc?.length && <p className="break-all"><span className="font-medium">Cc:</span> {approval.cc.join(", ")}</p>}{approval.knownContact && <p className="text-secondary-text">Known contact</p>}<p className="break-words font-medium">{approval.subject}</p>{approval.html && <p className="text-secondary-text">Custom HTML · plain-text version included</p>}<EmailPreviewFrames html={approval.html ? previewFor(!!approval.knownContact) : marketingEmailHtml(approval.body ?? "", approval.brand ?? "gravitypants", approval.subject, htmlOpts)} /></div>}
        <DialogFooter className="gap-2"><Button variant="outline" disabled={sending.isPending} onClick={() => setApproval(null)}>Cancel</Button><Button disabled={sending.isPending || !approval} onClick={() => { if (approval && !attempted) sending.mutate(approval); }}>{sending.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" strokeWidth={1.7} />}{sending.isPending ? "Sending…" : "Approve & send"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    </div>
  </div>;
}