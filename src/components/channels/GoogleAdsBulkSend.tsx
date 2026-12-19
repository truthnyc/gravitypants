import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getReelExports } from "@/lib/reels/reel-page.functions";
import { sendToGoogleAds } from "@/lib/google-ads/google-ads.functions";
import { sendGoogleReels, type GoogleBulkResult } from "@/lib/reels/google-bulk-send";
import { googleAdsKey } from "./GoogleAdsSend";

export function GoogleAdsBulkSend({ ws, ids, names, className, onDone }: { ws: string; ids: string[]; names: Map<string, string>; className: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<string[]>([]);
  const [results, setResults] = useState<GoogleBulkResult[]>([]);
  const active = useRef(false);
  const load = useServerFn(getReelExports), send = useServerFn(sendToGoogleAds), qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (selected: string[]) => {
      setResults((previous) => previous.filter((r) => !selected.includes(r.id)));
      return sendGoogleReels(selected,
        (id) => load({ data: { workspaceId: ws, id } }),
        (id, path) => send({ data: { workspaceId: ws, id, path } }),
        (result) => {
          setResults((previous) => [...previous.filter((r) => r.id !== result.id), result]);
          if (result.status === "processing") window.__lovableEvents?.track?.("project.google_ads_reel_sent", { source: "bulk" });
          void qc.invalidateQueries({ queryKey: googleAdsKey(ws, result.id) });
        });
    },
    onSettled: () => {
      active.current = false;
      for (const key of ["reels", "reel-channels", "reel-summary"]) void qc.invalidateQueries({ queryKey: [key] });
    },
  });
  const run = (selected: string[]) => {
    if (active.current) return;
    active.current = true;
    mutation.mutate(selected);
  };
  const failed = results.filter((r) => r.status === "failed").map((r) => r.id);
  const close = () => { if (!active.current) { setOpen(false); if (results.some((r) => r.status === "ready" || r.status === "processing")) onDone(); } };
  return <>
    <Button variant="ghost" className={className} onClick={() => { setSelection([...ids]); setResults([]); mutation.reset(); setOpen(true); }}>Send to Google Ads</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-y-auto" onEscapeKeyDown={(e) => { if (active.current) e.preventDefault(); }} onInteractOutside={(e) => { if (active.current) e.preventDefault(); }}>
        <DialogHeader className="pr-5">
          <DialogTitle>Send selected reels to Google Ads</DialogTitle>
          <DialogDescription>Send one MP4 per reel from its newest export, preferring 9:16, then 16:9, 1:1 and 4:5. Videos go to your connected account's asset library as unlisted videos. No campaigns are created and nothing is spent.</DialogDescription>
        </DialogHeader>
        <p role="status" className="text-[14px] tabular-nums">{mutation.isPending ? `Sending reels… ${results.length} of ${selection.length} checked. Keep this page open.` : results.length ? `${results.filter((r) => r.status === "ready" || r.status === "processing").length} accepted · ${results.filter((r) => r.status === "skipped").length} skipped · ${failed.length} failed` : `${selection.length} reels selected. Already-sent files will not upload again.`}</p>
        <ul className="max-h-72 space-y-2 overflow-y-auto">{selection.map((id) => {
          const result = results.find((r) => r.id === id);
          return <li key={id} className="rounded-sm bg-ap-panel px-3 py-2 text-[14px]">
            <p className="truncate font-medium">{names.get(id) ?? "Untitled reel"}</p>
            <p className="break-words text-[13px] text-secondary-text">{result ? `${result.status === "ready" ? "Ready" : result.status === "processing" ? "Processing" : result.status === "skipped" ? "Skipped" : "Failed"} · ${result.message}` : mutation.isPending ? "Waiting to send" : "Ready to send"}</p>
          </li>;
        })}</ul>
        {results.some((r) => r.status === "processing") && <p className="text-[13px] text-secondary-text">Check each reel's Channels tab for its final Ready state.</p>}
        <DialogFooter>
          <Button variant="outline" disabled={mutation.isPending} onClick={close}>{results.length ? "Done" : "Cancel"}</Button>
          {!results.length && <Button disabled={mutation.isPending} onClick={() => run(selection)}>Send {selection.length} reels</Button>}
          {!!failed.length && <Button disabled={mutation.isPending} onClick={() => run(failed)}>Try failed reels again</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}
