import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, MonitorPlay, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { KlaviyoSend } from "@/components/export/KlaviyoSend";
import { ShopifyPicker } from "@/components/channels/ShopifyPicker";
import { GoogleAdsSend, useReelGoogleAds } from "@/components/channels/GoogleAdsSend";
import { canSendToGoogleAds } from "@/lib/google-ads/google-ads";
import { getReelConnections, getReelExports } from "@/lib/reels/reel-page.functions";
import { getBrandHome, type HomeFile } from "@/lib/stillframe/brand-home.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { formatLabel } from "@/lib/channels/labels";
import { fileInfo } from "@/lib/reels/reel-page";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";
import { getCampaignMonitorStatus } from "@/lib/campaign-monitor/channel.functions";
import { CampaignMonitorDraft } from "@/components/channels/CampaignMonitorDraft";

type Target = { kind: "own"; id: string; name: string } | { kind: "brand"; reelKey: string; name: string };

export function useReelConnections() {
  const ws = getWorkspaceId(), fn = useServerFn(getReelConnections);
  return useQuery({ queryKey: ["reel-connections", ws], queryFn: () => fn({ data: { workspaceId: ws } }), staleTime: 5 * 60_000 });
}

const connectLink = "inline-flex h-10 items-center text-[13px] text-link hover:underline";

/** Channel sending and Campaign Monitor drafts for one reel; export files load only on intent. */
export function SendToChannels({ reel }: { reel: Target }) {
  const access = usePlanAccess();
  const conn = useReelConnections().data;
  const [channel, setChannel] = useState<"shopify" | "klaviyo" | "google" | "campaign-monitor" | null>(null);
  const [target, setTarget] = useState<HomeFile | null>(null);
  const [draftFile, setDraftFile] = useState<{ projectId: string; stamp: string; name: string } | null>(null);
  const draftTrigger = useRef<HTMLButtonElement>(null);
  const ws = getWorkspaceId(), ownFiles = useServerFn(getReelExports), home = useServerFn(getBrandHome);
  const cmStatus = useServerFn(getCampaignMonitorStatus);
  const cm = useQuery({ queryKey: ["reel-campaign-monitor", ws], queryFn: () => cmStatus({ data: { workspaceId: ws } }), enabled: access.canUse("channels") && reel.kind === "own", retry: false });
  const files = useQuery({
    queryKey: reel.kind === "own" ? ["channel-export-files", ws, reel.id] : ["brand-reel-files", ws, reel.reelKey],
    queryFn: async () => reel.kind === "own"
      ? (await ownFiles({ data: { workspaceId: ws, id: reel.id } })).map((f) => ({ label: `${formatLabel(f.ratio)} · ${f.kind.toUpperCase()}`, kind: f.kind, file: { name: f.name, kind: f.kind === "gif" ? "gif" : "mp4", source: { type: "export", projectId: reel.id, stamp: f.stamp } } as HomeFile }))
      : ((await home({ data: { workspaceId: ws, brandOnly: true } })).reels.find((r) => r.key === reel.reelKey)?.files ?? []).filter((f) => f.kind === "mp4").map((f) => { const r = fileInfo(f.name).ratio; return { label: `${r === "other" ? "Video" : formatLabel(r)} · MP4`, kind: "mp4", file: f }; }),
    enabled: !!channel && access.canUse("channels"), staleTime: 60_000,
  });
  const available = (files.data ?? []).filter((f) => channel === "google" ? canSendToGoogleAds({ kind: f.kind, ratio: fileInfo(f.file.name).ratio }) : channel === "klaviyo" || channel === "campaign-monitor" ? f.kind === "gif" : f.kind === "gif" || f.kind === "mp4");
  const google = useReelGoogleAds(ws, reel.kind === "own" ? reel.id : "", channel === "google" && reel.kind === "own");
  const googleState = (path: string) => google.data?.assets.find((a) => a.path === path)?.state;
  if (!access.canUse("channels")) return <><Button variant="outline" onClick={() => openUpgrade("channels")}><ShoppingBag className="size-4" strokeWidth={1.7} />Send to Shopify</Button>{reel.kind === "own" && <><Button variant="outline" onClick={() => openUpgrade("channels")}><Mail className="size-4" strokeWidth={1.7} />Send to Klaviyo</Button><Button variant="outline" onClick={() => openUpgrade("channels")}>Campaign Monitor draft</Button></>}</>;
  if (!conn) return null;
  const brand = reel.kind === "brand";
  return (
    <>
      {conn.shopify
        ? <Button variant="outline" className="h-10" data-cta="reel-send-shopify" onClick={() => setChannel("shopify")}><ShoppingBag className="size-4" strokeWidth={1.7} />Send to Shopify</Button>
        : <Link to="/app/channels" className={connectLink}>Connect Shopify in Channels</Link>}
      {brand
        ? <span className="inline-flex h-10 items-center text-[12px] text-secondary-text">Video only. For a GIF, ask us or make it from Reels.</span>
        : conn.klaviyo
          ? <Button variant="outline" className="h-10" data-cta="reel-send-klaviyo" onClick={() => setChannel("klaviyo")}><Mail className="size-4" strokeWidth={1.7} />Send to Klaviyo</Button>
          : <Link to="/app/channels" className={connectLink}>Connect Klaviyo in Channels</Link>}
      {brand ? null
        : conn.googleAds === "ready" && conn.canManage
          ? <Button variant="outline" className="h-10" data-cta="reel-send-google-ads" onClick={() => setChannel("google")}><MonitorPlay className="size-4" strokeWidth={1.7} />Send to Google Ads</Button>
          : conn.googleAds === "ready" ? null
          : <Link to="/app/channels" className={connectLink}>{conn.googleAds === "setup" ? "Choose a Google Ads account in Channels" : "Connect Google Ads in Channels"}</Link>}
      {!brand && (cm.isError ? <Button variant="outline" className="min-h-11" onClick={() => void cm.refetch()}>Retry Campaign Monitor</Button>
        : cm.isPending ? <Button variant="outline" className="min-h-11" disabled>Checking Campaign Monitor…</Button>
        : cm.data.connected ? <Button ref={draftTrigger} variant="outline" className="min-h-11" data-cta="reel-campaign-monitor-draft" disabled={!cm.data.canManage} onClick={() => setChannel("campaign-monitor")}><Mail className="size-4" strokeWidth={1.7} />Campaign Monitor draft</Button>
        : <Link to="/app/channels" className={connectLink}>Connect Campaign Monitor in Channels</Link>)}
      <Dialog open={!!channel} onOpenChange={(o) => !o && setChannel(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader><DialogTitle>{channel === "shopify" ? "Send to Shopify" : channel === "google" ? "Send to Google Ads" : channel === "campaign-monitor" ? "Choose a GIF for Campaign Monitor" : "Send to Klaviyo"}</DialogTitle><DialogDescription>{reel.name}</DialogDescription></DialogHeader>
          {files.isPending ? <p className="text-[13px]">Loading exported sizes…</p>
            : files.isError ? <><p role="alert" className="text-[13px]">Couldn't load the exported files.</p><Button onClick={() => void files.refetch()}>Try again</Button></>
            : !available.length ? (reel.kind === "own"
              ? <><p className="text-[13px] text-secondary-text">{channel === "campaign-monitor" ? "Export a GIF to create a Campaign Monitor email draft." : channel === "klaviyo" ? "Export a GIF to send this reel to Klaviyo." : channel === "google" ? "Export an MP4 in 9:16, 16:9, 1:1 or 4:5 to send this reel to Google Ads." : "These exports have expired. Export the reel again."}</p><Button asChild><Link to="/app/ad/$id/export" params={{ id: reel.id }}>Export reel</Link></Button></>
              : <p className="text-[13px] text-secondary-text">This reel has no video to send yet.</p>)
            : <>{channel === "google" && <p className="text-[12px] text-secondary-text">The video is uploaded unlisted and added to your Google Ads asset library. Nothing is spent. Once it is Ready, create a paused ad from the reel's Channels tab.</p>}<ul className="max-h-72 divide-y divide-border overflow-y-auto">{available.map((f) => (
              <li key={f.file.name + ("stamp" in f.file.source ? f.file.source.stamp : "")} className="flex items-center justify-between gap-3 py-2">
                <span className="text-[13px] tabular-nums">{f.label}</span>
                {channel === "google"
                  ? f.file.source.type === "export" && <GoogleAdsSend ws={ws} projectId={f.file.source.projectId} path={`${ws}/exports/${f.file.source.projectId}/${f.file.source.stamp}/${f.file.name}`} state={googleState(`${ws}/exports/${f.file.source.projectId}/${f.file.source.stamp}/${f.file.name}`)} />
                  : channel === "shopify"
                  ? <Button size="sm" variant="outline" onClick={() => { setChannel(null); setTarget(f.file); }}>Choose products</Button>
                  : channel === "campaign-monitor"
                  ? f.file.source.type === "export" && <Button size="sm" variant="outline" className="min-h-11" onClick={() => { if (f.file.source.type !== "export") return; setChannel(null); setDraftFile({ projectId: f.file.source.projectId, stamp: f.file.source.stamp, name: f.file.name }); }}>Use GIF</Button>
                  : f.file.source.type === "export" && <KlaviyoSend projectId={f.file.source.projectId} stamp={f.file.source.stamp} name={f.file.name} connected />}
              </li>))}</ul></>}
        </DialogContent>
      </Dialog>
      {target && <ShopifyPicker file={target} onClose={() => setTarget(null)} />}
      {draftFile && <CampaignMonitorDraft {...draftFile} reelName={reel.name} onClose={() => { setDraftFile(null); requestAnimationFrame(() => draftTrigger.current?.focus()); }} />}
    </>
  );
}
