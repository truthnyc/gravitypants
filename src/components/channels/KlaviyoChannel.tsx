import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { connectKlaviyo, disconnectKlaviyo } from "@/lib/stillframe/klaviyo.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { KLAVIYO_CONNECT_PROBLEMS } from "@/lib/stillframe/klaviyo-connect";
import { ChannelCard } from "./ChannelCard";
export function KlaviyoChannel({ connected, accountName, loading, refresh }: { connected: boolean; accountName: string | null; loading: boolean; refresh: () => void }) {
  const connect = useServerFn(connectKlaviyo), disconnect = useServerFn(disconnectKlaviyo);
  const [open, setOpen] = useState(false), [key, setKey] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const go = async () => { setBusy(true); setError(null); try { const r = await connect({ data: { workspaceId: getWorkspaceId(), apiKey: key } }); if (!r.ok) setError(r.error); else { setKey(""); setOpen(false); refresh(); toast.success("Klaviyo connected"); } } catch { setError(KLAVIYO_CONNECT_PROBLEMS.unknown); } finally { setBusy(false); } };
  return <ChannelCard name="Klaviyo" connected={connected} loading={loading} description="Send reels as GIFs to your emails.">
    {connected && <p className="text-[13px] text-secondary-text">{accountName ?? "Your Klaviyo account"}</p>}
    <div><Button disabled={loading} onClick={() => setOpen(true)}>{connected ? "Manage" : "Connect"}</Button></div>
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setKey(""); }}><DialogContent className="sm:max-w-[440px]"><DialogHeader><DialogTitle>{connected ? "Manage Klaviyo" : "Connect Klaviyo"}</DialogTitle><DialogDescription>{connected ? `Connected to ${accountName ?? "Klaviyo"}.` : "Use a private API key with Accounts read and Images full access."}</DialogDescription></DialogHeader>
    {connected ? <Button variant="outline" disabled={busy} onClick={() => { if (!window.confirm("Disconnect Klaviyo?")) return; setBusy(true); setError(null); void disconnect({ data: { workspaceId: getWorkspaceId() } }).then((r) => { if (!r.ok) { setError(r.error); return; } toast.success("Klaviyo disconnected"); setOpen(false); refresh(); }).catch(() => setError(KLAVIYO_CONNECT_PROBLEMS.disconnectUnknown)).finally(() => setBusy(false)); }}>Disconnect</Button>
    : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go(); }}><Input type="password" aria-label="Klaviyo private API key" placeholder="pk_..." value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /><div className="flex justify-end"><Button disabled={busy || !key.trim()}>{busy ? "Connecting…" : "Connect"}</Button></div></form>}
    {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
    </DialogContent></Dialog>
  </ChannelCard>;
}
