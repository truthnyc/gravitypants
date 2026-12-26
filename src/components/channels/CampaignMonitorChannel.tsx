import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { connectCampaignMonitor, disconnectCampaignMonitor } from "@/lib/campaign-monitor/channel.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { campaignMonitorStatusQuery } from "@/lib/channels/queries";
import { ChannelRow, RowButton, RowReason } from "./ChannelRow";
import { ChannelPanel, ConnectionSection, PanelFacts, PanelSection } from "./ChannelPanel";

const KEY_NOTE = "Use your brand's own Campaign Monitor API key, not a shared staff account. It is encrypted and kept on our servers.";
const KEY_HELP = "In Campaign Monitor, open Account settings → API keys. The key must have access to the client account and its lists.";

export function CampaignMonitorChannel() {
  const q = useQuery(campaignMonitorStatusQuery());
  const [open, setOpen] = useState(false), [panel, setPanel] = useState(false), [key, setKey] = useState(""), [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const connect = useServerFn(connectCampaignMonitor), disconnect = useServerFn(disconnectCampaignMonitor), qc = useQueryClient();
  const connected = q.data?.connected ?? false, canManage = q.data?.canManage ?? false;
  const account = q.data?.accountName ?? "Your Campaign Monitor account";
  const reset = () => { setKey(""); setError(null); setRemoving(false); };
  const done = () => { reset(); setOpen(false); setPanel(false); void q.refetch(); void qc.invalidateQueries({ queryKey: ["reel-campaign-monitor"] }); };
  const save = useMutation({ mutationFn: connect, retry: false, onSuccess: (r) => { if (!r.ok) setError(r.error); else { done(); toast.success("Campaign Monitor connected"); } }, onError: () => setError("Couldn't save this connection. Check your key and try again.") });
  const remove = useMutation({ mutationFn: disconnect, retry: false, onSuccess: () => { done(); toast.success("Campaign Monitor disconnected"); }, onError: () => setError("Couldn't disconnect Campaign Monitor. Try again.") });
  const busy = save.isPending || remove.isPending;
  const submit = (e: React.FormEvent) => { e.preventDefault(); setError(null); save.mutate({ data: { workspaceId: getWorkspaceId(), apiKey: key } }); };
  return <>
    <ChannelRow name="Campaign Monitor" status={q.isPending ? "loading" : q.isError ? "error" : connected ? "on" : "off"} onRetry={() => void q.refetch()}
      detail={q.isError ? "Couldn't check Campaign Monitor." : connected ? account : "Create email drafts with your exported GIFs. Nothing sends automatically."}>
      {!canManage ? <RowReason>Only workspace owners and admins can manage this connection.</RowReason>
        : connected ? <RowButton label="Manage" name="Campaign Monitor" onClick={() => { reset(); setPanel(true); }} />
        : <RowButton label="Connect" name="Campaign Monitor" primary onClick={() => { reset(); setOpen(true); }} />}
    </ChannelRow>
    <Dialog open={open} onOpenChange={(value) => { if (busy) return; setOpen(value); if (!value) reset(); }}>
      <DialogContent className="sm:max-w-[440px]" onEscapeKeyDown={(e) => { if (busy) e.preventDefault(); }}>
        <DialogHeader><DialogTitle>Connect Campaign Monitor</DialogTitle><DialogDescription>{KEY_NOTE}</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <label className="block space-y-2 text-[13px]">Campaign Monitor API key<Input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /></label>
          <p className="text-[13px] text-secondary-text">{KEY_HELP}</p>
          <div className="flex flex-wrap justify-end gap-2"><Button disabled={busy || !key.trim()}>{busy ? "Connecting…" : "Connect"}</Button></div>
        </form>
        {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
    <ChannelPanel open={panel && connected} onClose={() => { reset(); setPanel(false); }} busy={busy} dirty={key.trim() !== ""} title="Manage Campaign Monitor" description={`Connected to ${account}.`}>
      <PanelSection title="Account"><PanelFacts items={[["Account", account]]} /></PanelSection>
      <PanelSection title="API key">
        <form className="space-y-3" onSubmit={submit}>
          <p className="text-[13px] text-secondary-text">Paste a new key to replace this connection. {KEY_NOTE}</p>
          <label className="block space-y-2 text-[13px]">Campaign Monitor API key<Input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" /></label>
          <p className="text-[13px] text-secondary-text">{KEY_HELP}</p>
          <div className="flex justify-end"><Button disabled={busy || !key.trim()}>{save.isPending ? "Connecting…" : "Replace key"}</Button></div>
        </form>
      </PanelSection>
      {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
      <ConnectionSection>
        {removing ? <div className="w-full space-y-3"><p className="text-[14px]">Disconnect Campaign Monitor? Existing drafts in Campaign Monitor will stay there.</p><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => setRemoving(false)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={() => remove.mutate({ data: { workspaceId: getWorkspaceId() } })}>{remove.isPending ? "Disconnecting…" : "Disconnect"}</Button></div></div>
          : <Button variant="outline" disabled={busy} onClick={() => { setError(null); setRemoving(true); }}>Disconnect…</Button>}
      </ConnectionSection>
    </ChannelPanel>
  </>;
}
