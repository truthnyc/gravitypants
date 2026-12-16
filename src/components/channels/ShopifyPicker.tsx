import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { searchShopifyProducts, sendToShopify, type HomeFile } from "@/lib/stillframe/brand-home.functions";
/** Adds one file, or several reels' files at once, to the products picked here. */
export function ShopifyPicker({ file, files: many, skipped = [], onClose }: { file?: HomeFile; files?: { label: string; file: HomeFile }[]; skipped?: string[]; onClose: () => void }) {
  const files = many ?? (file ? [{ label: "", file }] : []);
  const search = useServerFn(searchShopifyProducts);
  const send = useServerFn(sendToShopify);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [products, setProducts] = useState<{ id: string; title: string; image: string | null }[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      void search({ data: { workspaceId: getWorkspaceId(), q } }).then((r) => {
        if (r.ok) setProducts(r.products); else { toast.error(r.error); setProducts([]); }
      });
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else if (n.size < 20) n.add(id); return n; });
  const go = async () => {
    setBusy(true);
    let added = 0, failed = 0;
    const errors: string[] = [];
    for (const { label, file: f } of files) {
      const source = f.source.type === "export" ? { ...f.source, name: f.name } : f.source;
      try {
        const r = await send({ data: { workspaceId: getWorkspaceId(), source, productIds: [...picked] } });
        if (!r.ok) errors.push(label ? `${label}: ${r.error}` : r.error); else { added += r.added; failed += r.failed; }
      } catch { errors.push(label ? `${label}: Shopify couldn't take this file.` : "Shopify couldn't take this file. Try again."); }
    }
    errors.forEach((e) => toast.error(e));
    if (added || failed) {
      const what = files.length > 1 ? `${files.length - errors.length} reel${files.length - errors.length === 1 ? "" : "s"} added` : "Added";
      toast.success(failed ? `${what}: ${added} of ${added + failed} product updates worked` : files.length > 1 ? `${what} to ${picked.size} product${picked.size === 1 ? "" : "s"}` : `Added to ${added} product page${added === 1 ? "" : "s"}`);
      void qc.invalidateQueries({ queryKey: ["reel-channels"] });
      void qc.invalidateQueries({ queryKey: ["reel-summary"] });
      onClose();
    }
    setBusy(false);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Add to product pages</DialogTitle>
          <DialogDescription>{files.length > 1 ? `Each reel's newest export goes onto the products you choose (MP4s as product videos, GIFs as images).` : files[0]?.file.kind === "gif" ? "The GIF goes in as a product image. Choose the products." : "The MP4 goes in as a product video. Choose the products."}</DialogDescription>
        </DialogHeader>
        {files.length > 1 && <ul className="max-h-24 overflow-y-auto text-[13px] text-secondary-text">{files.map((f) => <li key={f.label + f.file.name} className="truncate">{f.label} · {f.file.name}</li>)}</ul>}
        {skipped.length > 0 && <p className="text-[13px] text-secondary-text">Skipped {skipped.length} reel{skipped.length === 1 ? "" : "s"} with no saved export: {skipped.join(", ")}.</p>}
        <Input aria-label="Search products" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="max-h-[320px] space-y-1 overflow-y-auto">
          {products === null ? <li className="text-[13px] text-secondary-text">Loading products…</li> : products.length === 0 ? <li className="text-[13px] text-secondary-text">No products found.</li> : products.map((p) => (
            <li key={p.id}>
              <button type="button" aria-pressed={picked.has(p.id)} onClick={() => toggle(p.id)} className="flex w-full items-center gap-3 rounded-sm px-2 py-1.5 text-left text-[13px] hover:bg-ap-panel">
                <span className="h-9 w-9 shrink-0 overflow-hidden rounded-sm bg-ap-panel">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                {picked.has(p.id) && <Check size={16} strokeWidth={1.7} className="text-ap-blue" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button data-cta="brand-home-shopify-add" disabled={busy || picked.size === 0} onClick={() => void go()}>{busy ? "Adding" : `Add to ${picked.size || ""} product${picked.size === 1 ? "" : "s"}`.replace("  ", " ")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
