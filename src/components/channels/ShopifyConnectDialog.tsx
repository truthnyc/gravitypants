import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { startShopifyConnect, disconnectShopify } from "@/lib/stillframe/brand-home.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { SHOPIFY_CONNECT_PROBLEMS as P } from "@/lib/stillframe/shopify-connect";
import { ChannelCard } from "./ChannelCard";
export function ShopifyChannel({ shop, configured, loading, refresh }: { shop: string | null; configured: boolean; loading: boolean; refresh: () => void }) {
  const start = useServerFn(startShopifyConnect), disconnect = useServerFn(disconnectShopify);
  const [open, setOpen] = useState(false), [value, setValue] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const connect = async () => {
    setBusy(true); setError(null);
    try { const r = await start({ data: { workspaceId: getWorkspaceId(), shop: value } }); if (!r.ok) setError(r.error); else window.location.href = r.url; }
    catch { setError(P.unknown); }
    finally { setBusy(false); }
  };
  return <ChannelCard name="Shopify" connected={!!shop} loading={loading} description="Show reels on your product pages.">
    {shop && <p className="break-all text-[13px] text-secondary-text">{shop}</p>}
    <div><Button disabled={loading || !configured} onClick={() => { setError(null); setOpen(true); }}>{shop ? "Manage" : "Connect"}</Button></div>
    {!configured && !loading && <p className="text-[13px] text-secondary-text">Shopify connection isn't available yet.</p>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-[440px]"><DialogHeader><DialogTitle>{shop ? "Manage Shopify" : "Connect Shopify"}</DialogTitle><DialogDescription>{shop ? `Connected to ${shop}.` : "Enter your store address to connect Shopify."}</DialogDescription></DialogHeader>
      {shop ? <Button variant="outline" disabled={busy} onClick={() => { if (!window.confirm("Disconnect your Shopify store?")) return; setBusy(true); setError(null); void disconnect({ data: { workspaceId: getWorkspaceId() } }).then((r) => { if (!r.ok) { setError(r.error); return; } toast.success("Shopify disconnected"); setOpen(false); refresh(); }).catch(() => setError(P.disconnectUnknown)).finally(() => setBusy(false)); }}>Disconnect</Button>
      : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void connect(); }}><div className="space-y-2"><Input aria-label="Your store address" aria-describedby="shopify-domain-hint" placeholder="mystore.myshopify.com" value={value} onChange={(e) => setValue(e.target.value)} /><p id="shopify-domain-hint" className="text-[13px] text-secondary-text">Use your store's .myshopify.com address from Shopify admin → Settings → Domains.</p></div><div className="flex justify-end"><Button disabled={busy || !value.trim()}>{busy ? "Connecting…" : "Connect"}</Button></div></form>}
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </DialogContent></Dialog>
  </ChannelCard>;
}
