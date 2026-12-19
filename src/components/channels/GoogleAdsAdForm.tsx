import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatLabel } from "@/lib/channels/labels";
import { AD_LIMITS, GOOGLE_AD_COUNTRIES, GOOGLE_AD_LANGUAGES, adFormSchema } from "@/lib/google-ads/campaign";
import { createGoogleAd, getGoogleAdDefaults } from "@/lib/google-ads/campaign.functions";
import { getMediaUrl } from "@/lib/stillframe/media";

const selectCls = "mt-1 h-9 w-full rounded-sm border border-border bg-background px-2 text-[13px]";
const label = "block text-[13px] font-medium";
export const googleAdsListKey = (ws: string, id: string) => ["reel-google-ads-ads", ws, id] as const;

/** Google wants a square logo: the artwork is fitted into a 512px square with clear padding, never cropped. */
async function squarePng(src: Blob): Promise<string> {
  const url = URL.createObjectURL(src);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = 512, w = img.naturalWidth || size, h = img.naturalHeight || size, k = Math.min(size / w, size / h);
    const canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
    return canvas.toDataURL("image/png").split(",")[1] ?? "";
  } finally { URL.revokeObjectURL(url); }
}

/** Form for one paused Demand Gen ad from this reel. Nothing here turns an ad on. */
export function GoogleAdsAdForm({ ws, id, reelName, open, onClose }: { ws: string; id: string; reelName: string; open: boolean; onClose: () => void }) {
  const load = useServerFn(getGoogleAdDefaults), create = useServerFn(createGoogleAd), qc = useQueryClient();
  const d = useQuery({ queryKey: ["google-ad-defaults", ws, id], queryFn: () => load({ data: { workspaceId: ws, id } }), enabled: open, staleTime: 0, retry: false });
  const [f, setF] = useState({ headline: "", description: "", businessName: "", finalUrl: "", dailyBudget: "", country: "US", language: "en" });
  const [logo, setLogo] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<{ message: string; details?: string | null } | null>(null);

  useEffect(() => {
    if (!d.data) return;
    setF((p) => ({ ...p, headline: d.data.headline, description: d.data.description, businessName: d.data.businessName, finalUrl: d.data.finalUrl }));
    setError(null);
    let live = true;
    const path = d.data.logoPath;
    if (path) void (async () => {
      try {
        const url = /^https?:/.test(path) ? path : await getMediaUrl(path);
        if (!url) return;
        const png = await squarePng(await (await fetch(url)).blob());
        if (live && png) setLogo(png);
      } catch { /* the owner can choose a logo file instead */ }
    })();
    return () => { live = false; };
  }, [d.data]);

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    try { setLogo(await squarePng(file)); } catch { toast.error("That image couldn't be read. Try a PNG or JPG."); }
  };
  const submit = async () => {
    const parsed = adFormSchema.safeParse({ ...f, dailyBudget: Number(f.dailyBudget) });
    if (!parsed.success) { setError({ message: parsed.error.issues[0]?.message ?? "Check the form and try again." }); return; }
    if (!logo) { setError({ message: "Add a logo. Google requires one on every ad." }); return; }
    setBusy(true); setError(null);
    try {
      const r = await create({ data: { workspaceId: ws, id, ad: parsed.data, logoPng: logo } });
      if (r.ok) {
        window.__lovableEvents?.track?.("project.google_ads_ad_created", { videos: d.data?.videos.length ?? 0 });
        toast.success("Paused ad created. It won't run until the account owner turns it on.");
        void qc.invalidateQueries({ queryKey: googleAdsListKey(ws, id) });
        void qc.invalidateQueries({ queryKey: ["google-ads-created"] });
        onClose();
      } else setError({ message: r.error, details: r.details ?? null });
    } catch (e) { setError({ message: e instanceof Error ? e.message : "Couldn't create the ad. Try again." }); }
    setBusy(false);
  };
  const count = (v: string, max: number) => <span className={`ml-2 text-[12px] font-normal tabular-nums ${v.length > max ? "text-destructive" : "text-secondary-text"}`}>{v.length}/{max}</span>;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader><DialogTitle>Create paused ad</DialogTitle><DialogDescription>{reelName}{d.data?.account ? ` · ${d.data.account}` : ""}</DialogDescription></DialogHeader>
        {d.isPending ? <p role="status" className="text-[13px] text-secondary-text">Loading this reel's details…</p>
          : d.isError ? <><p role="alert" className="text-[13px]">{d.error instanceof Error ? d.error.message : "Couldn't load this reel."}</p><Button variant="outline" onClick={() => void d.refetch()}>Try again</Button></>
          : !d.data.videos.length ? <p className="text-[13px] text-secondary-text">Send this reel's 9:16, 1:1 or 16:9 video to Google Ads first. You can create the ad once it shows Ready.</p>
          : <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            <p className="text-[13px] text-secondary-text">Videos in this ad: {d.data.videos.map((v) => formatLabel(v)).join(", ")}. The ad is created paused, as a Demand Gen campaign for YouTube, Shorts, Discover and Gmail.</p>
            <label className={label}>Headline{count(f.headline, AD_LIMITS.headline)}<Input className="mt-1" value={f.headline} onChange={set("headline")} /></label>
            <label className={label}>Description{count(f.description, AD_LIMITS.description)}<Textarea className="mt-1" rows={2} value={f.description} onChange={set("description")} /></label>
            <label className={label}>Business name{count(f.businessName, AD_LIMITS.businessName)}<Input className="mt-1" value={f.businessName} onChange={set("businessName")} /></label>
            <label className={label}>Link people land on<Input className="mt-1" type="url" inputMode="url" placeholder="https://" value={f.finalUrl} onChange={set("finalUrl")} /></label>
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
              <div className="size-14 overflow-hidden rounded-sm border border-border bg-ap-panel">{logo && <img src={`data:image/png;base64,${logo}`} alt="Logo used in the ad" width={56} height={56} className="size-full object-contain" />}</div>
              <label className={label}>Logo<input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="mt-1 block w-full text-[12px] font-normal text-secondary-text" onChange={(e) => void pickLogo(e.target.files?.[0])} /><span className="mt-1 block text-[12px] font-normal text-secondary-text">Shown as a square. A wide logo is fitted in, not cropped.</span></label>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className={label}>Daily budget ({d.data.currency})<Input className="mt-1 tabular-nums" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0.00" value={f.dailyBudget} onChange={set("dailyBudget")} /></label>
              <label className={label}>Country<select className={selectCls} value={f.country} onChange={set("country")}>{Object.entries(GOOGLE_AD_COUNTRIES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></label>
              <label className={label}>Language<select className={selectCls} value={f.language} onChange={set("language")}>{Object.entries(GOOGLE_AD_LANGUAGES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></label>
            </div>
            <p className="text-[12px] text-secondary-text">Nothing is spent while the ad is paused. Only the account owner can turn it on or change this budget, here or in Google Ads.</p>
            {error && <div role="alert" className="text-[13px] text-destructive"><p>{error.message}</p>{error.details && <details className="mt-1 text-secondary-text"><summary className="cursor-pointer text-[12px]">Details</summary><p className="mt-1 break-words text-[12px]">{error.details}</p></details>}</div>}
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
              <Button type="submit" data-cta="reel-google-ads-create-ad" disabled={busy}>{busy ? "Creating…" : "Create paused ad"}</Button>
            </DialogFooter>
          </form>}
      </DialogContent>
    </Dialog>
  );
}
