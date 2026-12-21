import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Download, Store } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { getClaim, sendClaimToShopify, type ClaimView } from "@/lib/directory/claim-reel.functions";
import { searchShopifyProducts, startShopifyConnect } from "@/lib/stillframe/brand-home.functions";
import { SHOPIFY_CONNECT_PROBLEMS } from "@/lib/stillframe/shopify-connect";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";

export const Route = createFileRoute("/_authenticated/app/claim/$id")({
  validateSearch: z.object({ tab: z.enum(["shopify", "download"]).optional(), shopify: z.enum(["connected", "error", "expired"]).optional() }),
  head: () => ({
    meta: [
      { title: "Your Aimanté reel — Gravity Pants" },
      { name: "description", content: "Add your approved reel to your Shopify product pages, download it or embed it on your site." },
      { property: "og:title", content: "Your Aimanté reel — Gravity Pants" },
      { property: "og:description", content: "Put your approved reel on your own store." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ClaimPage,
});

function ClaimPage() {
  const { id } = Route.useParams();
  const { tab: initialTab, shopify } = Route.useSearch();
  const load = useServerFn(getClaim);
  const [claim, setClaim] = useState<ClaimView | null | undefined>(undefined);
  const [tab, setTab] = useState<"shopify" | "download">(initialTab ?? "shopify");
  const refresh = () => load({ data: { id } }).then(setClaim).catch(() => setClaim(null));
  useEffect(() => { void refresh(); }, [id]);
  useEffect(() => {
    if (shopify === "connected") toast.success("Shopify connected");
    else if (shopify) toast.error("Shopify didn't connect. Try again.");
  }, [shopify]);

  if (claim === undefined) return <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-16 text-secondary-text">Loading your reel…</main>;
  if (claim === null) return <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-16"><h1 className="text-[28px] font-semibold">This reel isn't in your account</h1></main>;

  return (
    <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-12 sm:py-16">
      <p className="text-[13px] font-semibold text-ap-blue">Your approved reel</p>
      <h1 className="mt-2 text-[clamp(28px,4vw,40px)] font-semibold tracking-[-0.03em]">{claim.brand}, your reel is in your account.</h1>
      <p className="mt-3 max-w-[620px] text-[16px] text-secondary-text">It's yours to use on your store and channels. It doesn't use any of your exports.</p>
      <div className="mt-10 grid gap-10 md:grid-cols-[300px_1fr]">
        <div>
          {claim.url && (claim.kind === "mp4"
            ? <video src={claim.url} autoPlay muted loop playsInline className="block w-full rounded-lg" />
            : <img src={claim.url} alt={`${claim.brand} reel`} className="block w-full rounded-lg" />)}
        </div>
        <div>
          <div role="tablist" className="inline-flex rounded-lg border border-border p-1">
            {(["shopify", "download"] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("rounded-lg px-3 py-1.5 text-[14px]", tab === t ? "bg-ap-panel font-medium" : "text-secondary-text")}>
                {t === "shopify" ? "Shopify store" : "Download or embed"}
              </button>
            ))}
          </div>
          <div className="mt-6">{tab === "shopify" ? <ShopifyStep claim={claim} onChange={() => void refresh()} /> : <DownloadStep claim={claim} />}</div>
        </div>
      </div>
    </main>
  );
}

function ShopifyStep({ claim, onChange }: { claim: ClaimView; onChange: () => void }) {
  const access = usePlanAccess(claim.workspaceId);
  const start = useServerFn(startShopifyConnect);
  const [shop, setShop] = useState("");
  const [busy, setBusy] = useState(false);
  if (!access.canUse("channels")) return <div className="space-y-3"><p className="text-[14px] text-secondary-text">Direct Shopify sending is part of Team. You can still download or embed this reel free.</p><Button onClick={() => openUpgrade("channels")}>Upgrade to Team</Button></div>;
  if (!claim.configured) return <p className="text-[14px] text-secondary-text">Shopify isn't available yet. Use Download or embed for now.</p>;
  if (!claim.shop) {
    const connect = async () => {
      setBusy(true);
      try {
        const r = await start({ data: { workspaceId: claim.workspaceId, shop, ret: `/app/claim/${claim.id}` } });
        if (r.ok) window.location.href = r.url; else { toast.error(r.error); setBusy(false); }
      } catch { toast.error(SHOPIFY_CONNECT_PROBLEMS.unknown); setBusy(false); }
    };
    return (
      <div className="max-w-[440px]">
        <h2 className="text-[18px] font-semibold">Connect your Shopify store</h2>
        <p className="mt-1 text-[14px] text-secondary-text">You'll approve access in Shopify. We never see your password.</p>
        <div className="mt-4 flex gap-2">
          <Input aria-label="Store address" aria-describedby="claim-shopify-domain-hint" placeholder="mystore.myshopify.com" value={shop} onChange={(e) => setShop(e.target.value)} />
          <Button data-cta="claim-shopify-connect" disabled={busy || !shop.trim()} onClick={() => void connect()}><Store size={16} strokeWidth={1.7} />Connect</Button>
        </div>
        <p id="claim-shopify-domain-hint" className="mt-2 text-[13px] text-secondary-text">Use your store's .myshopify.com address from Shopify admin → Settings → Domains.</p>
      </div>
    );
  }
  return <ProductPicker claim={claim} onChange={onChange} />;
}

function ProductPicker({ claim, onChange }: { claim: ClaimView; onChange: () => void }) {
  const search = useServerFn(searchShopifyProducts);
  const send = useServerFn(sendClaimToShopify);
  const [q, setQ] = useState("");
  const [products, setProducts] = useState<{ id: string; title: string; image: string | null }[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const status = new Map(claim.products.map((p) => [p.id, p]));
  useEffect(() => {
    const t = setTimeout(() => {
      void search({ data: { workspaceId: claim.workspaceId, q } }).then((r) => { if (r.ok) setProducts(r.products); else { toast.error(r.error); setProducts([]); } });
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else if (n.size < 20) n.add(id); return n; });
  const go = async (ids: string[]) => {
    setBusy(true);
    try {
      const r = await send({ data: { id: claim.id, productIds: ids } });
      if (!r.ok) toast.error(r.error);
      else if (r.failed) toast.error(`Added to ${r.added}; ${r.failed} didn't work. Try those again.`);
      else toast.success(r.added ? `Added to ${r.added} product page${r.added === 1 ? "" : "s"}` : "Those products already have the reel.");
      setPicked(new Set());
      onChange();
    } catch { toast.error("Shopify couldn't take this file. Try again."); }
    setBusy(false);
  };
  const failed = claim.products.filter((p) => p.status === "failed");
  return (
    <div>
      <h2 className="text-[18px] font-semibold">Choose products</h2>
      <p className="mt-1 text-[14px] text-secondary-text">Connected to {claim.shop}. The reel goes in as a product {claim.kind === "mp4" ? "video" : "image"}.</p>
      <Input className="mt-4" aria-label="Search products" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-2 max-h-[340px] space-y-1 overflow-y-auto">
        {products === null ? <li className="text-[13px] text-secondary-text">Loading products…</li> : products.length === 0 ? <li className="text-[13px] text-secondary-text">No products found.</li> : products.map((p) => {
          const s = status.get(p.id);
          const done = s?.status === "added";
          return (
            <li key={p.id}>
              <button type="button" disabled={done} aria-pressed={picked.has(p.id)} onClick={() => toggle(p.id)} className="flex w-full items-center gap-3 rounded-sm px-2 py-1.5 text-left text-[13px] hover:bg-ap-panel disabled:opacity-70">
                <span className="h-9 w-9 shrink-0 overflow-hidden rounded-sm bg-ap-panel">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</span>
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                {done ? <span className="text-[12px] text-secondary-text">Added</span> : picked.has(p.id) && <Check size={16} strokeWidth={1.7} className="text-ap-blue" />}
              </button>
            </li>
          );
        })}
      </ul>
      <Button className="mt-4" data-cta="claim-shopify-add" disabled={busy || picked.size === 0} onClick={() => void go([...picked])}>{busy ? "Adding…" : picked.size ? `Add to ${picked.size} product${picked.size === 1 ? "" : "s"}` : "Add to products"}</Button>
      {claim.products.length > 0 && (
        <ul className="mt-6 space-y-1 text-[13px]">
          {claim.products.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3">
              <span className="truncate">{p.title ?? "Product"}</span>
              <span className={p.status === "added" ? "text-secondary-text" : "text-destructive"}>{p.status === "added" ? "Added" : "Didn't work"}</span>
            </li>
          ))}
        </ul>
      )}
      {failed.length > 0 && <Button variant="outline" className="mt-3" disabled={busy} onClick={() => void go(failed.map((p) => p.id))}>Try again</Button>}
    </div>
  );
}

function DownloadStep({ claim }: { claim: ClaimView }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="max-w-[520px]">
      <h2 className="text-[18px] font-semibold">Download</h2>
      <p className="mt-1 text-[14px] text-secondary-text">Use the {claim.kind.toUpperCase()} anywhere you like.</p>
      {claim.downloadUrl && <Button asChild className="mt-3"><a href={claim.downloadUrl} data-cta="claim-download"><Download size={16} strokeWidth={1.7} />Download {claim.kind.toUpperCase()}</a></Button>}
      <h2 className="mt-10 text-[18px] font-semibold">Embed on your website</h2>
      {claim.embed ? (
        <>
          <p className="mt-1 text-[14px] text-secondary-text">Paste this code into your site. It plays your reel from Aimanté.</p>
          <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-sm border border-border bg-ap-panel p-3 text-[12px]">{claim.embed}</pre>
          <Button variant="outline" className="mt-3" onClick={() => void navigator.clipboard.writeText(claim.embed ?? "").then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>
            {copied ? <Check size={16} strokeWidth={1.7} /> : <Copy size={16} strokeWidth={1.7} />}{copied ? "Copied" : "Copy code"}
          </Button>
        </>
      ) : <p className="mt-1 text-[14px] text-secondary-text">The embed code appears here once your reel is live on Aimanté. We'll email you when it is.</p>}
    </div>
  );
}
