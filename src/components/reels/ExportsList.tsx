import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { MEDIA_BUCKET } from "@/lib/stillframe/media";
import { deleteMyExport } from "@/lib/stillframe/account.functions";
import { ratioOfFile } from "@/lib/reels/formats";
import { formatLabel } from "@/lib/channels/labels";
import { ReelPlaceholder } from "@/components/reels/ReelPlaceholder";

/** "4:5 vertical · MP4"; the raw file name when the size can't be read. */
export function fileLabel(file: string): string {
  const ratio = ratioOfFile(file);
  const ext = /\.([a-z0-9]+)$/i.exec(file)?.[1];
  return ratio && ext ? `${formatLabel(ratio)} · ${ext.toUpperCase()}` : file;
}



type Item = { projectId: string; name: string; stamp: string; files: string[] };

const parse = (stamp: string) => new Date(stamp.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, "T$1:$2:$3.$4Z"));
const when = (stamp: string) => {
  const d = parse(stamp);
  return isNaN(d.getTime()) ? stamp : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};
const daysLeft = (stamp: string) => {
  const d = parse(stamp);
  if (isNaN(d.getTime())) return "";
  const left = Math.max(0, Math.ceil(30 - (Date.now() - d.getTime()) / 86_400_000));
  return left <= 1 ? "Deleted within a day" : `${left} days left`;
};

export function ExportsPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [liveAds, setLiveAds] = useState<Set<string>>(new Set());
  const [thumbs, setThumbs] = useState<Map<string, string>>(new Map());

  useEffect(() => {
    let alive = true;
    void (async () => {
      const ws = getWorkspaceId();
      const root = `${ws}/exports`;
      const { data: projects } = await supabase.storage.from(MEDIA_BUCKET).list(root, { limit: 500 });
      const ids = (projects ?? []).filter((p) => !p.id).map((p) => p.name);
      const names = new Map<string, string>();
      if (ids.length) {
        const { data } = await supabase.from("projects").select("id,name,thumb_path,thumbnail_url").in("id", ids);
        const rows = (data ?? []) as { id: string; name: string; thumb_path: string | null; thumbnail_url: string | null }[];
        for (const p of rows) names.set(p.id, p.name);
        void (async () => {
          // One batch per bucket, like listReels: poster first, first-photo fallback.
          const own = rows.filter((r) => r.thumb_path).map((r) => r.thumb_path as string);
          const legacy = rows.filter((r) => !r.thumb_path && r.thumbnail_url && !r.thumbnail_url.startsWith("http")).map((r) => r.thumbnail_url as string);
          const signed = new Map<string, string>();
          if (own.length) for (const x of (await supabase.storage.from("reel-thumbnails").createSignedUrls(own, 3600)).data ?? []) if (x.path && x.signedUrl) signed.set(`t:${x.path}`, x.signedUrl);
          if (legacy.length) for (const x of (await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(legacy, 3600)).data ?? []) if (x.path && x.signedUrl) signed.set(`m:${x.path}`, x.signedUrl);
          const out = new Map<string, string>();
          for (const r of rows) {
            const url = r.thumb_path ? signed.get(`t:${r.thumb_path}`) : r.thumbnail_url?.startsWith("http") ? r.thumbnail_url : r.thumbnail_url ? signed.get(`m:${r.thumbnail_url}`) : undefined;
            if (url) out.set(r.id, url);
          }
          if (alive) setThumbs(out);
        })();
        const { data: reels } = await supabase.from("directory_reels").select("ad_id").in("ad_id", ids).eq("status", "live");
        if (alive) setLiveAds(new Set((reels ?? []).map((r: { ad_id: string }) => r.ad_id)));
      }
      const out: Item[] = [];
      await Promise.all(
        ids.map(async (pid) => {
          const { data: stamps } = await supabase.storage.from(MEDIA_BUCKET).list(`${root}/${pid}`, { limit: 100 });
          await Promise.all(
            (stamps ?? []).filter((s) => !s.id).map(async (s) => {
              const { data: files } = await supabase.storage.from(MEDIA_BUCKET).list(`${root}/${pid}/${s.name}`, { limit: 100 });
              const list = (files ?? []).filter((f) => f.id).map((f) => f.name);
              if (list.length) out.push({ projectId: pid, name: names.get(pid) ?? "Untitled reel", stamp: s.name, files: list });
            }),
          );
        }),
      );
      out.sort((a, b) => (a.stamp < b.stamp ? 1 : -1));
      if (alive) setItems(out);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const download = async (it: Item, file: string) => {
    const { data, error } = await supabase.storage
      .from(MEDIA_BUCKET)
      .createSignedUrl(`${getWorkspaceId()}/exports/${it.projectId}/${it.stamp}/${file}`, 300, { download: file });
    if (error || !data) {
      toast.error("That file couldn't be downloaded. Try again.");
      return;
    }
    window.location.href = data.signedUrl;
  };

  const remove = async (it: Item) => {
    const published = liveAds.has(it.projectId);
    const msg = published
      ? `Delete this export of "${it.name}"? The files are removed, but the export still counts toward your plan. This reel is live in the Directory — deleting the export won't unpublish it.`
      : `Delete this export of "${it.name}"? The files are removed, but the export still counts toward your plan.`;
    if (!window.confirm(msg)) return;
    const key = `${it.projectId}/${it.stamp}`;
    setBusy(key);
    try {
      await deleteMyExport({ data: { workspaceId: getWorkspaceId(), projectId: it.projectId, stamp: it.stamp } });
      setItems((prev) => (prev ?? []).filter((x) => `${x.projectId}/${x.stamp}` !== key));
      toast.success("Export deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That export couldn't be deleted. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] space-y-5 px-4 md:px-6 pb-16 pt-6 sm:px-8 sm:pt-8">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Exports</h1>
        <p className="mt-1 text-[14px] text-secondary-text">Every finished export is kept for 30 days.</p>
      </div>
      {items === null ? (
        <p className="text-[13px] text-secondary-text">Loading your exports…</p>
      ) : items.length === 0 ? (
        <section className="rounded-sm bg-card p-10 text-center shadow-card">
          <h2 className="text-[17px] font-semibold">No exports yet</h2>
          <p className="mt-1 text-[13px] text-secondary-text">Exported videos and GIFs will appear here.</p>
          <Button asChild className="mt-4">
            <Link to="/app/reels">Go to Reels</Link>
          </Button>
        </section>
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <section key={`${it.projectId}/${it.stamp}`} className="flex gap-3 rounded-sm bg-card p-4 shadow-card">
              <div className="h-14 w-11 shrink-0 overflow-hidden rounded-sm bg-ap-panel">
                {thumbs.get(it.projectId) ? <img src={thumbs.get(it.projectId)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : <ReelPlaceholder name={it.name} small />}
              </div>
              <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <Link to="/app/reel/$key" params={{ key: `own:${it.projectId}` }} className="text-[15px] font-semibold hover:underline">
                  {it.name}
                </Link>
                <span className="flex items-center gap-1 text-[12px] text-secondary-text nums">
                  {when(it.stamp)} · {daysLeft(it.stamp)}
                  <button
                    type="button"
                    data-cta="delete-export"
                    disabled={busy === `${it.projectId}/${it.stamp}`}
                    onClick={() => void remove(it)}
                    aria-label={`Delete export of ${it.name}`}
                    className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg text-secondary-text hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 size={15} strokeWidth={1.7} />
                  </button>
                </span>
              </div>
              <ul className="space-y-1">
                {it.files.map((f) => (
                  <li key={f} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="truncate" title={f}>{fileLabel(f)}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => void download(it, f)}>
                        <Download strokeWidth={1.7} /> Download
                      </Button>
                    </span>

                  </li>
                ))}
              </ul>
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
