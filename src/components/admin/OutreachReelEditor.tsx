import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminOpenOutreachReel, adminOutreachReelDetail, adminReplaceOutreachReel } from "@/lib/stillframe/admin.functions";
import { PREVIEW_MAX_BYTES, previewMedia, type PreviewMedia } from "@/lib/stillframe/marketing-send";

const message = (e: unknown) => e instanceof Error ? e.message : "Couldn't update this reel. Try again.";

/** One place to link the original and deliberately update an unapproved invitation, never an email or public reel. */
export function OutreachReelEditor({ id, brand, onClose, onReturnFocus }: { id: string; brand: string; onClose: () => void; onReturnFocus: () => void }) {
  const detail = useServerFn(adminOutreachReelDetail);
  const open = useServerFn(adminOpenOutreachReel);
  const replace = useServerFn(adminReplaceOutreachReel);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [file, setFile] = useState<PreviewMedia | null>(null);
  const [fileError, setFileError] = useState("");
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const [fileReading, setFileReading] = useState(false);
  const q = useQuery({ queryKey: ["admin", "outreach-reel", id, search, page], queryFn: () => detail({ data: { id, search, page } }), placeholderData: (previous) => previous });
  const source = selected ?? q.data?.source?.id ?? null;
  const start = useMutation({
    mutationFn: (projectId: string) => open({ data: { id, projectId, confirmed: true } }),
    onSuccess: async (result) => {
      await qc.invalidateQueries({ queryKey: ["admin", "open", result.projectId] });
      await qc.invalidateQueries({ queryKey: ["admin", "outreach-reel", id] });
      await navigate({ to: "/app/ad/$id/edit", params: { id: result.projectId } });
    }, onError: (e) => toast.error(message(e)),
  });
  const update = useMutation({
    mutationFn: async () => {
      if (!file || !q.data?.invitation.previewPath) throw new Error("Choose an updated export first.");
      return replace({ data: { id, expectedPath: q.data.invitation.previewPath, media: file, confirmed: true } });
    },
    onSuccess: async () => {
      setFile(null);
      await Promise.all([qc.invalidateQueries({ queryKey: ["admin", "outreach"] }), qc.invalidateQueries({ queryKey: ["admin", "outreach-reel", id] })]);
      toast.success("Invitation reel updated. No email was sent and nothing was published.");
    }, onError: (e) => toast.error(message(e)),
  });
  const busy = start.isPending || update.isPending || fileReading;
  return <Dialog open onOpenChange={(value) => { if (!value && !busy) onClose(); }}>
    <DialogContent onCloseAutoFocus={(e) => { e.preventDefault(); onReturnFocus(); }} className="max-h-[90dvh] overflow-y-auto sm:max-w-[640px]" onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }} onPointerDownOutside={(e) => { if (busy || file) e.preventDefault(); }}>
      <DialogHeader><DialogTitle>Edit reel · {brand}</DialogTitle><DialogDescription>Editing does not approve or publish this reel. The invitation keeps its current exported file until you replace it below.</DialogDescription></DialogHeader>
      {q.isLoading ? <p role="status">Loading reels…</p> : q.isError ? <div role="alert"><p>{message(q.error)}</p><Button variant="outline" onClick={() => void q.refetch()}>Try again</Button></div> : q.data && <>
        <section className="min-w-0 space-y-3" aria-label="Reel sent with invitation">
          <h3 className="font-semibold">Reel sent with invitation</h3>
          {q.data.invitation.previewPath && <p className="break-words text-sm">{q.data.invitation.previewPath.split("/").pop()}</p>}
          {q.data.invitation.previewUrl && failedPreview !== q.data.invitation.previewUrl ? <div className="flex min-h-40 items-center justify-center rounded-sm border border-border bg-control-fill p-2">
            {/\.mp4$/i.test(q.data.invitation.previewPath ?? "")
              ? <video aria-label={`Reel sent to ${brand}`} controls playsInline preload="none" src={q.data.invitation.previewUrl} className="max-h-72 max-w-full" onError={() => setFailedPreview(q.data!.invitation.previewUrl)} />
              : <img alt={`Reel sent to ${brand}`} src={q.data.invitation.previewUrl} className="max-h-72 max-w-full object-contain" onError={() => setFailedPreview(q.data!.invitation.previewUrl)} />}
          </div> : <p role="status" className="text-sm text-secondary-text">{q.data.invitation.previewPath ? q.data.invitation.previewError ?? "Couldn't display the sent reel. Try again." : "No reel was attached to this invitation."}</p>}
          {(q.data.invitation.previewError || failedPreview === q.data.invitation.previewUrl && !!failedPreview) && <Button variant="outline" size="sm" disabled={q.isFetching} onClick={() => { setFailedPreview(null); void q.refetch(); }}>Reload sent reel</Button>}
        </section>
        <section className="min-w-0 space-y-3 border-t border-border pt-4" aria-label="Original reel">
          <h3 className="font-semibold">Original reel</h3>
          {q.data.source ? <p className="break-words text-sm">Linked: <strong>{q.data.source.name}</strong> · {q.data.source.brand}</p> : <p className="text-sm text-secondary-text">The sent file is shown above. It was attached without a link to its editable reel, so the list below contains saved reels—not invitation attachments. Search using the original reel’s title, which may differ from the brand name, and choose it once. If it was made elsewhere, upload a new export below instead.</p>}
          <Input aria-label="Search original reels" placeholder="Search by reel name" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <fieldset className="max-h-60 space-y-1 overflow-y-auto rounded-sm border border-border p-2"><legend className="sr-only">Choose the original reel</legend>
            {q.data.projects.map((p) => <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm p-2 text-sm focus-within:ring-2 focus-within:ring-ring"><input type="radio" name="originalReel" value={p.id} checked={source === p.id} onChange={() => setSelected(p.id)} /><span className="min-w-0 break-words"><span className="font-medium">{p.name}</span><span className="block text-xs text-secondary-text">{p.brand}</span></span></label>)}
            {!q.data.projects.length && <p className="text-sm text-secondary-text">No reels match. Try another reel name.</p>}
          </fieldset>
          <div className="flex items-center justify-between gap-2"><Button size="sm" variant="outline" disabled={page === 1 || busy} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-sm tabular-nums">Page {page}</span><Button size="sm" variant="outline" disabled={!q.data.hasMore || busy} onClick={() => setPage(page + 1)}>Next</Button></div>
          <p className="text-sm text-secondary-text">Open for editing enables 30 minutes of audited staff editing. Changes save automatically in the existing editor; export again when finished.</p>
          <Button disabled={!source || busy || q.isFetching} onClick={() => { if (source) start.mutate(source); }}>{start.isPending ? "Opening…" : "Open for editing"}</Button>
        </section>
        <section className="min-w-0 space-y-3 border-t border-border pt-4" aria-label="Replace invitation reel">
          <h3 className="font-semibold">Replace invitation reel</h3>
          {q.data.invitation.approved ? <p className="text-sm text-secondary-text">Already approved. Use Admin → Directory to replace its published video.</p> : <>
            <p className="break-words text-sm text-secondary-text">After editing and exporting, upload the new file here. This updates the invitation preview link only—not an attachment already emailed or a public Directory reel. No email is sent.</p>
            <Input type="file" aria-label="Updated invitation export" accept="image/gif,video/mp4,image/png,image/jpeg" disabled={busy} onChange={(e) => {
              const chosen = e.target.files?.[0]; e.target.value = ""; setFile(null); setFileError("");
              if (!chosen) return;
              if (chosen.size > PREVIEW_MAX_BYTES) { setFileError("Choose an exported file up to 5 MB."); return; }
              setFileReading(true);
              const reader = new FileReader();
              reader.onload = () => { const parsed = previewMedia.safeParse({ name: chosen.name, type: chosen.type, data: String(reader.result).split(",")[1] }); setFileReading(false); if (parsed.success) setFile(parsed.data); else setFileError("Choose a GIF, MP4, PNG or JPEG with a simple filename."); };
              reader.onerror = () => { setFileReading(false); setFileError("Couldn't read this file. Choose it again."); };
              reader.readAsDataURL(chosen);
            }} />
            <p className="text-xs text-secondary-text">GIF, MP4, PNG or JPEG · up to 5 MB</p>
            {fileError && <p role="alert" className="text-sm text-destructive">{fileError}</p>}
            {file && <p className="break-words text-sm">Ready to replace: <strong>{file.name}</strong></p>}
            <Button variant="outline" disabled={!file || !q.data.invitation.previewPath || busy} onClick={() => update.mutate()}>{update.isPending ? "Replacing…" : "Confirm replacement"}</Button>
          </>}
        </section>
      </>}
      <div className="flex justify-end"><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button></div>
    </DialogContent>
  </Dialog>;
}
