import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { formatCustomerId } from "@/lib/google-ads/google-ads";
import { disconnectGoogleAds, getGoogleAdsStatus, selectGoogleAdsAccount, selectGoogleAdsChannel, startGoogleAdsConnect } from "@/lib/google-ads/google-ads.functions";
import { GoogleAdsDisconnect } from "./GoogleAdsDisconnect";
import { GoogleAdsNotice } from "./GoogleAdsNotice";
import { ChannelCard } from "./ChannelCard";

const selectCls = "mt-1 h-9 w-full rounded-sm border border-border bg-background px-2 text-[13px]";

/** Google Ads connection for the workspace: the owner connects and picks the ad account; everyone else sees the state. */
export function GoogleAdsCard() {
  const ws = getWorkspaceId();
  const status = useServerFn(getGoogleAdsStatus), start = useServerFn(startGoogleAdsConnect), pick = useServerFn(selectGoogleAdsAccount), disconnect = useServerFn(disconnectGoogleAds), saveChannel = useServerFn(selectGoogleAdsChannel);
  const q = useQuery({ queryKey: ["channel-google-ads", ws], queryFn: () => status({ data: { workspaceId: ws } }) });
  const [busy, setBusy] = useState(false), [notice, setNotice] = useState(false), [leaving, setLeaving] = useState(false);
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
    if (r.ok) { window.__lovableEvents?.track?.("project.google_ads_disconnected", {}); toast.success("Google Ads disconnected"); void q.refetch(); } else toast.error(r.error);
  };

  const connected = s?.connected ?? false;
  const attention = !!s && s.connected && (s.needsReconnect || !s.selected);
  return (
    <ChannelCard name="Google Ads" connected={connected} attention={attention} loading={q.isPending} description="Google Ads — Send reels to YouTube, Shorts, Discover and Gmail as paused Demand Gen ads, and see results here.">
      {q.isError ? <p role="alert" className="text-[13px] text-secondary-text">Couldn't check Google Ads. <button type="button" className="text-link hover:underline" onClick={() => void q.refetch()}>Try again</button></p>
        : !s ? null
        : !s.configured && !s.connected ? <p className="text-[13px] text-secondary-text">Google Ads connection isn't available yet.</p>
        : !s.connected ? (s.isOwner
          ? <div><Button data-cta="channels-google-ads-connect" disabled={busy} onClick={() => setNotice(true)}>Connect Google Ads</Button></div>
          : <p className="text-[13px] text-secondary-text">Only the account owner can connect Google Ads.</p>)
        : <div className="space-y-3">
          <p className="break-words text-[13px] leading-relaxed text-secondary-text">
            {s.email ? `Signed in as ${s.email}` : "Signed in with Google"} · {s.selected ? <>Ad account {s.selected.name ?? "Unnamed"} <span className="tabular-nums">({formatCustomerId(s.selected.id)})</span>{s.selected.currency ? ` · ${s.selected.currency}` : ""}</> : "No ad account chosen"} · Videos are uploaded unlisted to {s.channelId ? <>your YouTube channel <span className="break-all">({s.channelId})</span></> : "the YouTube channel Google manages for this ad account"}
          </p>
          {s.needsReconnect && <p className="text-[13px] text-ap-amber">Your Google sign-in is no longer valid.{s.isOwner ? "" : " Ask the account owner to reconnect."}</p>}
          {!s.needsReconnect && !s.selected && <p className="text-[13px] text-ap-amber">Choose the ad account your reels should go to.</p>}
          {s.isOwner ? <>
            {s.accounts.length > 1 || !s.selected ? <label className="block text-[13px] font-medium">
              Ad account
              <select className={selectCls} value={s.selected?.id ?? ""} disabled={busy} onChange={(e) => void choose(e.target.value)}>
                <option value="">Choose…</option>
                {s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({formatCustomerId(a.id)}){a.managerName ? ` · via ${a.managerName}` : ""}</option>)}
              </select>
            </label> : null}
            <fieldset className="space-y-2 text-[13px]">
              <legend className="font-medium">YouTube channel</legend>
              <label className="flex items-start gap-2"><input type="radio" name="google-ads-channel" className="mt-0.5" checked={!(own ?? !!s.channelId)} disabled={busy} onChange={() => { setOwn(false); if (s.channelId) void useChannel(null); }} /><span>The channel Google manages for this ad account</span></label>
              <label className="flex items-start gap-2"><input type="radio" name="google-ads-channel" className="mt-0.5" checked={own ?? !!s.channelId} disabled={busy} onChange={() => setOwn(true)} /><span>My own YouTube channel</span></label>
              {(own ?? !!s.channelId) && <form className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={(e) => { e.preventDefault(); void useChannel(channel); }}>
                <Input aria-label="YouTube channel ID or link" aria-describedby="google-ads-channel-hint" placeholder={s.channelId ?? "Channel ID (starts with UC) or channel link"} value={channel} onChange={(e) => setChannel(e.target.value)} />
                <Button type="submit" variant="outline" disabled={busy || !channel.trim()}>Save</Button>
                <p id="google-ads-channel-hint" className="col-span-2 text-[12px] text-secondary-text">Find it in YouTube Studio under Settings, Channel, Advanced settings. Your Google sign-in must own or manage the channel.</p>
              </form>}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <Button variant={s.needsReconnect ? "default" : "ghost"} disabled={busy} onClick={() => setNotice(true)}>Reconnect</Button>
              <Button variant="ghost" disabled={busy} onClick={() => setLeaving(true)}>Disconnect</Button>
            </div>
          </> : <p className="text-[12px] text-secondary-text">Only the account owner can change this connection.</p>}
        </div>}
      <GoogleAdsNotice open={notice} busy={busy} onCancel={() => setNotice(false)} onContinue={() => void connect()} />
      <GoogleAdsDisconnect open={leaving} busy={busy} onCancel={() => setLeaving(false)} onConfirm={() => void remove()} />
    </ChannelCard>
  );
}
