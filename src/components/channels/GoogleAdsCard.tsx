import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { formatCustomerId } from "@/lib/google-ads/google-ads";
import { disconnectGoogleAds, type getGoogleAdsStatus, selectGoogleAdsAccount, selectGoogleAdsChannel, startGoogleAdsConnect } from "@/lib/google-ads/google-ads.functions";
import { googleAdsStatusQuery } from "@/lib/channels/queries";
import { googleAdsDetail } from "@/lib/channels/status";
import { GoogleAdsDisconnect } from "./GoogleAdsDisconnect";
import { GoogleAdsNotice } from "./GoogleAdsNotice";
import { ChannelRow, RowButton, RowReason } from "./ChannelRow";
import { ChannelPanel, ConnectionSection, PanelFacts, PanelSection } from "./ChannelPanel";

const selectCls = "mt-1 h-9 w-full rounded-sm border border-border bg-background px-2 text-[13px]";
const NAME = "Google Ads";
type Connected = Extract<Awaited<ReturnType<typeof getGoogleAdsStatus>>, { connected: true }>;

/** Google Ads connection for the workspace: the owner connects and picks the ad account; everyone else sees the state. */
export function GoogleAdsCard() {
  const ws = getWorkspaceId();
  const start = useServerFn(startGoogleAdsConnect), pick = useServerFn(selectGoogleAdsAccount), disconnect = useServerFn(disconnectGoogleAds), saveChannel = useServerFn(selectGoogleAdsChannel);
  const q = useQuery(googleAdsStatusQuery());
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(false), [leaving, setLeaving] = useState(false), [panel, setPanel] = useState(false);
  const [own, setOwn] = useState<boolean | null>(null), [channel, setChannel] = useState("");
  const s = q.data;

  const connect = async () => {
    setBusy(true);
    try {
      const r = await start({ data: { workspaceId: ws, origin: window.location.origin } });
      if (r.ok) { window.location.href = r.url; return; }
      toast.error(r.error);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't start. Try again."); }
    setBusy(false);
  };
  const choose = async (customerId: string) => {
    if (!customerId) return;
    setBusy(true);
    const r = await pick({ data: { workspaceId: ws, customerId } }).catch(() => ({ ok: false as const, error: "Couldn't save. Try again." }));
    setBusy(false);
    if (r.ok) { toast.success("Ad account saved"); void q.refetch(); } else toast.error(r.error);
  };
  const useChannel = async (value: string | null) => {
    setBusy(true);
    const r = await saveChannel({ data: { workspaceId: ws, channel: value } }).catch(() => ({ ok: false as const, error: "Couldn't save. Try again." }));
    setBusy(false);
    if (r.ok) { toast.success(value === null ? "Videos will go to the channel Google manages" : "YouTube channel saved"); setOwn(null); setChannel(""); void q.refetch(); } else toast.error(r.error);
  };
  const remove = async () => {
    setBusy(true);
    const r = await disconnect({ data: { workspaceId: ws } }).catch(() => ({ ok: false as const, error: "Couldn't disconnect. Try again." }));
    setBusy(false);
    setLeaving(false);
    if (r.ok) { window.__lovableEvents?.track?.("project.google_ads_disconnected", {}); toast.success("Google Ads disconnected"); setPanel(false); void q.refetch(); } else toast.error(r.error);
  };
  const close = () => { setOwn(null); setChannel(""); setPanel(false); };

  const on: Connected | null = s !== undefined && s.connected === true ? (s as Connected) : null;
  const reason = !on ? null : on.needsReconnect ? `Your Google sign-in is no longer valid.${on.isOwner ? "" : " Ask the account owner to reconnect."}` : !on.selected ? "Choose the ad account your reels should go to." : null;
  const account = on ? googleAdsDetail(on.selected, formatCustomerId) : "";
  return <>
    <ChannelRow name={NAME} status={q.isPending ? "loading" : q.isError ? "error" : reason ? "attention" : on ? "on" : "off"} onRetry={() => void q.refetch()}
      detail={q.isError ? "Couldn't check Google Ads." : reason ?? (on ? account : s && !s.configured ? "Google Ads connection isn't available yet." : "Send reels to YouTube, Shorts, Discover and Gmail as paused ads.")}>
      {!s ? null : !on ? (!s.configured ? null : s.isOwner ? <RowButton label="Connect" name={NAME} primary data-cta="channels-google-ads-connect" disabled={busy} onClick={() => setNotice(true)} /> : <RowReason>Only the account owner can connect Google Ads.</RowReason>)
        : !on.isOwner ? <RowButton label="Details" name={NAME} onClick={() => setPanel(true)} />
        : on.needsReconnect ? <><Button variant="ghost" className="min-h-11 lg:min-h-0" aria-label={`Manage ${NAME}`} onClick={() => setPanel(true)}>Manage</Button><RowButton label="Reconnect" name={NAME} primary disabled={busy} onClick={() => setNotice(true)} /></>
        : !on.selected ? <RowButton label="Choose an ad account" name={`for ${NAME}`} primary onClick={() => setPanel(true)} />
        : <RowButton label="Manage" name={NAME} onClick={() => setPanel(true)} />}
    </ChannelRow>
    <ChannelPanel open={panel && !!on} onClose={close} busy={busy} dirty={channel.trim() !== ""} title={on?.isOwner ? "Manage Google Ads" : "Google Ads details"} description={on?.selected ? `Connected to ${account}.` : "Connected. No ad account chosen yet."}>
      {on && <>
        {reason && <p className="text-[13px] text-ap-amber">{reason}</p>}
        <PanelSection title="Account"><PanelFacts items={[
          ["Signed in as", on.email ?? "Signed in with Google"],
          ["Ad account", on.selected ? <>{on.selected.name ?? "Unnamed"} <span className="tabular-nums">({formatCustomerId(on.selected.id)})</span>{on.selected.currency ? ` · ${on.selected.currency}` : ""}</> : "No ad account chosen"],
          ["Videos go to", on.channelId ? <>Your YouTube channel <span className="break-all">({on.channelId})</span>, uploaded unlisted</> : "The YouTube channel Google manages for this ad account, uploaded unlisted"],
        ]} /></PanelSection>
        {on.isOwner ? <PanelSection title="Settings">
          {on.accounts.length > 1 || !on.selected ? <label className="block text-[13px] font-medium">
            Ad account
            <select className={selectCls} value={on.selected?.id ?? ""} disabled={busy} onChange={(e) => void choose(e.target.value)}>
              <option value="">Choose…</option>
              {on.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({formatCustomerId(a.id)}){a.managerName ? ` · via ${a.managerName}` : ""}</option>)}
            </select>
          </label> : null}
          <fieldset className="space-y-2 text-[13px]">
            <legend className="font-medium">YouTube channel</legend>
            <label className="flex items-start gap-2"><input type="radio" name="google-ads-channel" className="mt-0.5" checked={!(own ?? !!on.channelId)} disabled={busy} onChange={() => { setOwn(false); setChannel(""); if (on.channelId) void useChannel(null); }} /><span>The channel Google manages for this ad account</span></label>
            <label className="flex items-start gap-2"><input type="radio" name="google-ads-channel" className="mt-0.5" checked={own ?? !!on.channelId} disabled={busy} onChange={() => setOwn(true)} /><span>My own YouTube channel</span></label>
            {(own ?? !!on.channelId) && <form className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={(e) => { e.preventDefault(); void useChannel(channel); }}>
              <Input aria-label="YouTube channel ID or link" aria-describedby="google-ads-channel-hint" placeholder={on.channelId ?? "Channel ID (starts with UC) or channel link"} value={channel} onChange={(e) => setChannel(e.target.value)} />
              <Button type="submit" variant="outline" disabled={busy || !channel.trim()}>Save</Button>
              <p id="google-ads-channel-hint" className="col-span-2 text-[12px] text-secondary-text">Find it in YouTube Studio under Settings, Channel, Advanced settings. Your Google sign-in must own or manage the channel.</p>
            </form>}
          </fieldset>
        </PanelSection> : <p className="text-[13px] text-secondary-text">Only the account owner can change this connection.</p>}
        {on.isOwner && <ConnectionSection>
          <Button variant={on.needsReconnect ? "default" : "outline"} disabled={busy} onClick={() => setNotice(true)}>Reconnect</Button>
          <Button variant="outline" disabled={busy} onClick={() => setLeaving(true)}>Disconnect</Button>
        </ConnectionSection>}
      </>}
    </ChannelPanel>
    <GoogleAdsNotice open={notice} busy={busy} onCancel={() => setNotice(false)} onContinue={() => void connect()} />
    <GoogleAdsDisconnect open={leaving} busy={busy} onCancel={() => setLeaving(false)} onConfirm={() => void remove()} />
  </>;
}
