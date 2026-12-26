import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { connectCampaignMonitor, disconnectCampaignMonitor } from "@/lib/campaign-monitor/channel.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { ChannelCard } from "./ChannelCard";

export function CampaignMonitorChannel({ connected, accountName, canManage, refresh }: { connected: boolean; accountName: string | null; canManage: boolean; refresh: () => void }) {
  const [open, setOpen] = useState(false), [key, setKey] = useState(""), [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const connect = useServerFn(connectCampaignMonitor), disconnect = useServerFn(disconnectCampaignMonitor), qc = useQueryClient();
  const done = () => { setKey(""); setError(null); setRemoving(false); setOpen(false); refresh(); void qc.invalidateQueries({ queryKey: ["reel-campaign-monitor"] }); };
  const save = useMutation({ mutationFn: connect, retry: false, onSuccess: (r) => { if (!r.ok) setError(r.error); else { done(); toast.success("Campaign Monitor connected"); } }, onError: () => setError("Couldn't save this connection. Check your key and try again.") });
  const remove = useMutation({ mutationFn: disconnect, retry: false, onSuccess: () => { done(); toast.success("Campaign Monitor disconnected"); }, onError: () => setError("Couldn't disconnect Campaign Monitor. Try again.") });
  const busy = save.isPending || remove.isPending;
  return <ChannelCard name="Campaign Monitor" connected={connected} description="Create email drafts with your exported GIFs. Nothing sends automatically.">
    {connected && <p className="break-words text-[13px] text-secondary-text">{accountName ?? "Your Campaign Monitor account"}</p>}
    <div><Button className="min-h-11" disabled={!canManage} onClick={() => setOpen(true)}>{connected ? "Manage" : "Connect"}</Button></div>
    {!canManage && <p className="text-[12px] text-secondary-text">Only workspace owners and admins can manage this connection.</p>}
    <Dialog open={open} onOpenChange={(value) => { if (busy) return; setOpen(value); if (!value) { setKey(""); setError(null); setRemoving(false); } }}>
      <DialogContent className="sm:max-w-[440px]" onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}>
        <DialogHeader><DialogTitle>{connected ? "Manage Campaign Monitor" : "Connect Campaign Monitor"}</DialogTitle>
          <DialogDescription>Use your brand's own Campaign Monitor API key, not a shared staff account. It is encrypted and kept on our servers.</DialogDescription></DialogHeader>
        {removing ? <div className="space-y-4"><p className="text-[14px]">Disconnect Campaign Monitor? Existing drafts in Campaign Monitor will stay there.</p><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setRemoving(false)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={() => remove.mutate({ data: { workspaceId: getWorkspaceId() } })}>{busy ? "Disconnecting…" : "Disconnect"}</Button></div></div>
          : <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setError(null); save.mutate({ data: { workspaceId: getWorkspaceId(), apiKey: key } }); }}>
            {connected && <p className="text-[13px] text-secondary-text">Connected to {accountName ?? "Campaign Monitor"}. Paste a new key to replace this connection.</p>}
            <label className="block space-y-2 text-[13px]">Campaign Monitor API key<Input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /></label>
            <p className="text-[13px] text-secondary-text">In Campaign Monitor, open Account settings → API keys. The key must have access to the client account and its lists.</p>
            <div className="flex flex-wrap justify-end gap-2">{connected && <Button type="button" variant="outline" disabled={busy} onClick={() => { setError(null); setRemoving(true); }}>Disconnect…</Button>}<Button disabled={busy || !key.trim()}>{busy ? "Connecting…" : connected ? "Replace key" : "Connect"}</Button></div>
          </form>}
        {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  </ChannelCard>;
}