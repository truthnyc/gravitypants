import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminGetOutreachSettings, adminMarketingSender, adminOutreachReelUrl } from "@/lib/stillframe/admin.functions";
import { marketingEmailHtml, senderDisplay, type EmailBrand } from "@/lib/stillframe/marketing-send";
import { EmailPreviewFrames } from "./EmailPreviewFrames";

export function FollowUpEmailPreview({ id, brand, to, cc, subject, body, knownContact, includePreview, onReady }: {
  id: string; brand: EmailBrand; to: string; cc: string[]; subject: string; body: string;
  knownContact: boolean; includePreview: boolean; onReady: (ready: boolean) => void;
}) {
  const settingsFn = useServerFn(adminGetOutreachSettings);
  const senderFn = useServerFn(adminMarketingSender);
  const reelFn = useServerFn(adminOutreachReelUrl);
  const settings = useQuery({ queryKey: ["admin", "outreach-settings"], queryFn: () => settingsFn() });
  const sender = useQuery({ queryKey: ["admin", "marketing-sender"], queryFn: () => senderFn(), retry: false, staleTime: 60000 });
  const reel = useQuery({ queryKey: ["admin", "followup-reel-preview", id], queryFn: () => reelFn({ data: { id } }), enabled: includePreview, retry: false, staleTime: 300000 });
  const url = includePreview ? reel.data?.url : undefined;
  const video = !!url && new URL(url).pathname.toLowerCase().endsWith(".mp4");
  const html = marketingEmailHtml(body, brand, subject, {
    knownContact, mailingAddress: settings.data?.mailingAddress ?? "",
    ...(url && !video ? { previewSrc: url } : {}),
  });
  const error = settings.error || sender.error || (includePreview && reel.error);
  const ready = settings.isSuccess && sender.isSuccess && !!settings.data.senderName &&
    (knownContact || !!settings.data.mailingAddress) && (!includePreview || reel.isSuccess);
  useEffect(() => { onReady(ready); return () => onReady(false); }, [ready, onReady]);
  return <div className="min-w-0 space-y-4">
    <div className="space-y-1 text-sm">
      <p className="break-all"><span className="font-medium">From:</span> {settings.data?.senderName && senderDisplay(settings.data.senderName, brand)} {sender.data?.email}</p>
      <p className="break-all"><span className="font-medium">To:</span> {to}</p>
      {!!cc.length && <p className="break-all"><span className="font-medium">Cc:</span> {cc.join(", ")}</p>}
      <p className="break-words font-medium">{subject}</p>
    </div>
    {error ? <p role="alert" className="text-sm text-destructive">{error instanceof Error ? error.message : "Couldn't load the email preview."}</p> : settings.isPending || sender.isPending || (includePreview && reel.isPending) ? <p role="status" className="text-sm text-secondary-text">Loading preview…</p> : <>
      <EmailPreviewFrames html={html} title="Follow-up email preview" />
      {video && url && <section aria-label="Original reel attachment" className="space-y-2">
        <p className="break-all text-sm font-medium">Attached: {decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "reel.mp4")}</p>
        <video aria-label="Original reel attachment" src={url} controls playsInline preload="metadata" className="mx-auto max-h-80 w-full rounded bg-control-fill object-contain" />
        <p className="text-xs text-secondary-text">MP4 is sent as an attachment, not an inline email player.</p>
      </section>}
    </>}
  </div>;
}