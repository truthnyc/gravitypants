import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { connectKlaviyo, disconnectKlaviyo } from "@/lib/stillframe/klaviyo.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { KLAVIYO_CONNECT_PROBLEMS } from "@/lib/stillframe/klaviyo-connect";
import { klaviyoStatusQuery } from "@/lib/channels/queries";
import { ChannelRow, RowButton, RowReason } from "./ChannelRow";
import { ChannelPanel, ConnectionSection, PanelFacts, PanelSection } from "./ChannelPanel";
import { ChannelWorkspaceLabel } from "./ChannelWorkspace";

/** canManage is a hint for what to show; the server still decides who may connect or disconnect. */
export function KlaviyoChannel({ canManage }: { canManage?: boolean | undefined }) {
  const q = useQuery(klaviyoStatusQuery());
  const connect = useServerFn(connectKlaviyo), disconnect = useServerFn(disconnectKlaviyo);
  const [open, setOpen] = useState(false), [panel, setPanel] = useState(false), [key, setKey] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const connected = q.data?.connected ?? false;
  const account = q.data?.connected ? q.data.accountName ?? "Your Klaviyo account" : "";
  const go = async () => { setBusy(true); setError(null); try { const r = await connect({ data: { workspaceId: getWorkspaceId(), apiKey: key } }); if (!r.ok) setError(r.error); else { setKey(""); setOpen(false); void q.refetch(); toast.success("Klaviyo connected"); } } catch { setError(KLAVIYO_CONNECT_PROBLEMS.unknown); } finally { setBusy(false); } };
  const remove = () => {
    if (!window.confirm("Disconnect Klaviyo?")) return;
    setBusy(true); setError(null);
    void disconnect({ data: { workspaceId: getWorkspaceId() } }).then((r) => { if (!r.ok) { setError(r.error); return; } toast.success("Klaviyo disconnected"); setPanel(false); void q.refetch(); }).catch(() => setError(KLAVIYO_CONNECT_PROBLEMS.disconnectUnknown)).finally(() => setBusy(false));
  };
  return <>
    <ChannelRow name="Klaviyo" status={q.isPending ? "loading" : q.isError ? "error" : connected ? "on" : "off"} onRetry={() => void q.refetch()}
      detail={q.isError ? "Couldn't check Klaviyo." : connected ? account : "Send reels as GIFs to your emails."}>
      {canManage === false ? <RowReason>{KLAVIYO_CONNECT_PROBLEMS.notAdmin}</RowReason>
        : connected ? <RowButton label="Manage" name="Klaviyo" onClick={() => { setError(null); setPanel(true); }} />
        : <RowButton label="Connect" name="Klaviyo" primary onClick={() => { setError(null); setOpen(true); }} />}
    </ChannelRow>
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setKey(""); }}><DialogContent className="sm:max-w-[440px]"><DialogHeader><DialogTitle>Connect Klaviyo</DialogTitle><ChannelWorkspaceLabel /><DialogDescription>Use a private API key with Accounts read and Images full access.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go(); }}><Input type="password" aria-label="Klaviyo private API key" placeholder="pk_..." value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /><div className="flex justify-end"><Button disabled={busy || !key.trim()}>{busy ? "Connecting…" : "Connect"}</Button></div></form>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </DialogContent></Dialog>
    <ChannelPanel open={panel && connected} onClose={() => setPanel(false)} busy={busy} title="Manage Klaviyo" description={`Connected to ${account || "Klaviyo"}.`}>
      <PanelSection title="Account"><PanelFacts items={[["Account", account]]} /></PanelSection>
      <ConnectionSection note="GIFs already in your Klaviyo image library stay there.">
        <Button variant="outline" disabled={busy} onClick={remove}>{busy ? "Disconnecting…" : "Disconnect"}</Button>
      </ConnectionSection>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </ChannelPanel>
  </>;
}
