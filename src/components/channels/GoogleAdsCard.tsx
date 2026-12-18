import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { formatCustomerId } from "@/lib/google-ads/google-ads";
import { disconnectGoogleAds, getGoogleAdsStatus, selectGoogleAdsAccount, startGoogleAdsConnect } from "@/lib/google-ads/google-ads.functions";
import { ChannelCard } from "./ChannelCard";

const selectCls = "mt-1 h-9 w-full rounded-sm border border-border bg-background px-2 text-[13px]";

/** Google Ads connection for the workspace: the owner connects and picks the ad account; everyone else sees the state. */
export function GoogleAdsCard() {
  const ws = getWorkspaceId();
  const status = useServerFn(getGoogleAdsStatus), start = useServerFn(startGoogleAdsConnect), pick = useServerFn(selectGoogleAdsAccount), disconnect = useServerFn(disconnectGoogleAds);
  const q = useQuery({ queryKey: ["channel-google-ads", ws], queryFn: () => status({ data: { workspaceId: ws } }) });
  const [busy, setBusy] = useState(false);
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
  const remove = async () => {
    if (!window.confirm("Disconnect Google Ads? Videos already in your Google Ads account stay there.")) return;
    setBusy(true);
    const r = await disconnect({ data: { workspaceId: ws } }).catch(() => ({ ok: false as const, error: "Couldn't disconnect. Try again." }));
    setBusy(false);
    if (r.ok) { toast.success("Google Ads disconnected"); void q.refetch(); } else toast.error(r.error);
  };

  const connected = s?.connected ?? false;
  const attention = !!s && s.connected && (s.needsReconnect || !s.selected);
  return (
    <ChannelCard name="Google Ads" connected={connected} attention={attention} loading={q.isPending} description="Send reels to your Google Ads account as video assets for YouTube, Shorts and Demand Gen.">
      {q.isError ? <p role="alert" className="text-[13px] text-secondary-text">Couldn't check Google Ads. <button type="button" className="text-link hover:underline" onClick={() => void q.refetch()}>Try again</button></p>
        : !s ? null
        : !s.configured && !s.connected ? <p className="text-[13px] text-secondary-text">Google Ads connection isn't available yet.</p>
        : !s.connected ? (s.isOwner
          ? <div><Button data-cta="channels-google-ads-connect" disabled={busy} onClick={() => void connect()}>Connect Google Ads</Button></div>
          : <p className="text-[13px] text-secondary-text">Only the account owner can connect Google Ads.</p>)
        : <div className="space-y-3">
          <p className="break-words text-[13px] leading-relaxed text-secondary-text">
            {s.email ? `Signed in as ${s.email}` : "Signed in with Google"} · {s.selected ? <>Ad account {s.selected.name ?? "Unnamed"} <span className="tabular-nums">({formatCustomerId(s.selected.id)})</span>{s.selected.currency ? ` · ${s.selected.currency}` : ""}</> : "No ad account chosen"} · Videos are kept unlisted on a YouTube channel Google manages for the account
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
            <div className="flex flex-wrap gap-2">
              <Button variant={s.needsReconnect ? "default" : "ghost"} disabled={busy} onClick={() => void connect()}>Reconnect</Button>
              <Button variant="ghost" disabled={busy} onClick={() => void remove()}>Disconnect</Button>
            </div>
          </> : <p className="text-[12px] text-secondary-text">Only the account owner can change this connection.</p>}
        </div>}
    </ChannelCard>
  );
}
