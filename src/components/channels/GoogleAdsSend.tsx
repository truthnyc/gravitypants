import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge, type StatusTone } from "@/components/app-ui/StatusBadge";
import { formatLabel } from "@/lib/channels/labels";
import { assetStateLabel } from "@/lib/google-ads/google-ads";
import { getReelGoogleAds, sendToGoogleAds } from "@/lib/google-ads/google-ads.functions";

const TONE: Record<string, StatusTone> = { uploading: "amber", processing: "amber", ready: "green", failed: "red" };
export const googleAdsKey = (ws: string, id: string) => ["reel-google-ads", ws, id] as const;

/** This reel's Google Ads videos. While any is still processing the list checks again every 20 seconds. */
export function useReelGoogleAds(ws: string, id: string, enabled = true) {
  const fn = useServerFn(getReelGoogleAds);
  return useQuery({
    queryKey: googleAdsKey(ws, id), queryFn: () => fn({ data: { workspaceId: ws, id } }), enabled,
    refetchInterval: (q) => (q.state.data?.assets.some((a) => a.state === "processing") ? 20_000 : false),
  });
}

/** Sends one exported file, or shows where it already is. The same file is never uploaded twice. */
export function GoogleAdsSend({ ws, projectId, path, state }: { ws: string; projectId: string; path: string; state?: string | undefined }) {
  const send = useServerFn(sendToGoogleAds), qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const r = await send({ data: { workspaceId: ws, id: projectId, path } });
      if (r.ok && r.state !== "ready") window.__lovableEvents?.track?.("project.google_ads_reel_sent", { source: "reel" });
      if (r.ok) toast.success(r.state === "ready" ? "Already in your Google Ads account" : "Sent. Google is processing the video, usually a few minutes.");
      else toast.error(r.error);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't send. Try again."); }
    setBusy(false);
    void qc.invalidateQueries({ queryKey: googleAdsKey(ws, projectId) });
    void qc.invalidateQueries({ queryKey: ["reel-channels"] });
    void qc.invalidateQueries({ queryKey: ["reel-summary"] });
  };
  if (busy) return <StatusBadge label="Uploading" tone="amber" />;
  if (state === "ready" || state === "processing") return <StatusBadge label={assetStateLabel(state)} tone={TONE[state] ?? "amber"} />;
  return <Button size="sm" variant="outline" onClick={() => void go()}>{state === "failed" || state === "uploading" ? "Try again" : "Send"}</Button>;
}

/** Reel page list: each video sent to Google Ads with its state, and Retry on a failed one. */
export function GoogleAdsAssets({ ws, id }: { ws: string; id: string }) {
  const q = useReelGoogleAds(ws, id);
  if (q.isLoading) return <div className="mt-2 h-10 animate-pulse rounded-sm bg-ap-panel" />;
  if (q.isError) return <p role="alert" className="mt-1 text-[14px] text-secondary-text">Couldn't load Google Ads sends. <button type="button" className="text-link hover:underline" onClick={() => void q.refetch()}>Try again</button></p>;
  const d = q.data;
  if (!d?.assets.length) return <p className="mt-1 text-[14px] text-secondary-text">None yet.</p>;
  return (
    <>
      {d.needsReconnect && <p className="mt-1 text-[13px] text-ap-amber">Google Ads needs reconnecting on Channels before videos can finish.</p>}
      <ul className="mt-2 space-y-1.5">{d.assets.map((a) => (
        <li key={a.id} className="rounded-sm bg-card px-3 py-2 text-[14px] shadow-card">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <span className="truncate">{a.format ? formatLabel(a.format) : a.fileName}{d.account ? ` · ${d.account}` : ""}</span>
            <span className="flex items-center gap-2">
              {a.state === "failed" && d.canManage ? <GoogleAdsSend ws={ws} projectId={id} path={a.path} state="failed" /> : null}
              <StatusBadge label={assetStateLabel(a.state)} tone={TONE[a.state] ?? "amber"} />
            </span>
          </div>
          {a.state === "failed" && a.error && <div className="mt-1 text-[13px] text-secondary-text"><p>{a.error}</p>{a.details && <details className="mt-1"><summary className="cursor-pointer text-[12px]">Details</summary><p className="mt-1 break-words text-[12px]">{a.details}</p></details>}</div>}
          {a.state === "ready" && <p className="mt-1 text-[12px] text-secondary-text">In your Google Ads asset library as "{a.title}". Create a paused ad from it below.</p>}
        </li>))}</ul>
    </>
  );
}
