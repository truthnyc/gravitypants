import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { startShopifyConnect, disconnectShopify } from "@/lib/stillframe/brand-home.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { SHOPIFY_CONNECT_PROBLEMS as P } from "@/lib/stillframe/shopify-connect";
import { shopifyStatusQuery } from "@/lib/channels/queries";
import { ChannelRow, RowButton, RowReason } from "./ChannelRow";
import { ChannelPanel, ConnectionSection, PanelFacts, PanelSection } from "./ChannelPanel";
import { ChannelWorkspaceLabel } from "./ChannelWorkspace";

/** canManage is a hint for what to show; the server still decides who may connect or disconnect. */
export function ShopifyChannel({ canManage }: { canManage?: boolean | undefined }) {
  const q = useQuery(shopifyStatusQuery());
  const start = useServerFn(startShopifyConnect), disconnect = useServerFn(disconnectShopify);
  const [open, setOpen] = useState(false), [panel, setPanel] = useState(false), [value, setValue] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const shop = q.data?.shop ?? null, configured = q.data?.configured ?? false;
  const connect = async () => {
    setBusy(true); setError(null);
    try { const r = await start({ data: { workspaceId: getWorkspaceId(), shop: value } }); if (!r.ok) setError(r.error); else window.location.href = r.url; }
    catch { setError(P.unknown); }
    finally { setBusy(false); }
  };
  const remove = () => {
    if (!window.confirm("Disconnect your Shopify store?")) return;
    setBusy(true); setError(null);
    void disconnect({ data: { workspaceId: getWorkspaceId() } }).then((r) => { if (!r.ok) { setError(r.error); return; } toast.success("Shopify disconnected"); setPanel(false); void q.refetch(); }).catch(() => setError(P.disconnectUnknown)).finally(() => setBusy(false));
  };
  return <>
    <ChannelRow id="shopify-channel" name="Shopify" status={q.isPending ? "loading" : q.isError ? "error" : shop ? "on" : "off"} onRetry={() => void q.refetch()}
      detail={q.isError ? "Couldn't check Shopify." : shop ?? (configured ? "Show reels on your product pages." : "Shopify connection isn't available yet.")}>
      {canManage === false ? <RowReason>{P.notAdmin}</RowReason>
        : shop ? <RowButton label="Manage" name="Shopify" onClick={() => { setError(null); setPanel(true); }} />
        : configured ? <RowButton label="Connect" name="Shopify" primary onClick={() => { setError(null); setOpen(true); }} /> : null}
    </ChannelRow>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-[440px]"><DialogHeader><DialogTitle>Connect Shopify</DialogTitle><ChannelWorkspaceLabel /><DialogDescription>Enter your store address to connect Shopify.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void connect(); }}><div className="space-y-2"><Input aria-label="Your store address" aria-describedby="shopify-domain-hint" placeholder="mystore.myshopify.com" value={value} onChange={(e) => setValue(e.target.value)} /><p id="shopify-domain-hint" className="text-[13px] text-secondary-text">Use your store's .myshopify.com address from Shopify admin → Settings → Domains.</p></div><div className="flex justify-end"><Button disabled={busy || !value.trim()}>{busy ? "Connecting…" : "Connect"}</Button></div></form>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </DialogContent></Dialog>
    <ChannelPanel open={panel && !!shop} onClose={() => setPanel(false)} busy={busy} title="Manage Shopify" description={`Connected to ${shop ?? "your store"}.`}>
      <PanelSection title="Store"><PanelFacts items={[["Store address", shop ?? ""]]} /></PanelSection>
      <ConnectionSection note="Reels already on your product pages stay in Shopify.">
        <Button variant="outline" disabled={busy} onClick={remove}>{busy ? "Disconnecting…" : "Disconnect"}</Button>
      </ConnectionSection>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </ChannelPanel>
  </>;
}
