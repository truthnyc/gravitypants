import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { instagramForPage, metaConnectIssue, type MetaConnectSearch } from "@/lib/meta/meta";
import { ReconnectBanner } from "./ReconnectBanner";
import { disconnectMeta, getMetaStatus, selectMetaAssets, startMetaConnect } from "@/lib/meta/meta.functions";

type Status = Awaited<ReturnType<typeof getMetaStatus>>;
const selectCls = "h-9 w-full rounded-sm border border-border bg-background px-2 text-[13px]";

export function MetaCard({ result }: { result?: MetaConnectSearch }) {
  const status = useServerFn(getMetaStatus);
  const start = useServerFn(startMetaConnect);
  const save = useServerFn(selectMetaAssets);
  const disconnect = useServerFn(disconnectMeta);
  const [s, setS] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState({ adAccountId: "", pageId: "", instagramId: "", pixelId: "", budget: "" });
  const issue = result?.meta && result.meta !== "connected" ? metaConnectIssue(result.meta, result.step) : null;
  const refresh = () => status({ data: { workspaceId: getWorkspaceId() } }).then((r) => {
    setS(r);
    if (r.connected) setSel({ adAccountId: r.selected.adAccountId ?? "", pageId: r.selected.pageId ?? "", instagramId: r.selected.instagramId ?? "", pixelId: r.selected.pixelId ?? "", budget: r.selected.maxDailyBudget == null ? "" : String(r.selected.maxDailyBudget) });
  }).catch(() => setS(null));
  useEffect(() => { void refresh(); }, []);

  const connect = async () => {
    setBusy(true);
    try {
      const r = await start({ data: { workspaceId: getWorkspaceId(), origin: window.location.origin } });
      if (!r.ok) { toast.error(r.error); setBusy(false); return; }
      window.location.href = r.url;
    } catch { toast.error("Couldn't start. Try again."); setBusy(false); }
  };
  const onSave = async () => {
    const b = sel.budget.trim() === "" ? null : Number(sel.budget);
    if (b !== null && (!Number.isFinite(b) || b <= 0 || b > 100000)) { toast.error("Enter a daily budget between 0.01 and 100,000."); return; }
    setBusy(true);
    const n = (v: string) => v || null;
    const r = await save({ data: { workspaceId: getWorkspaceId(), adAccountId: n(sel.adAccountId), pageId: n(sel.pageId), instagramId: n(sel.instagramId), pixelId: n(sel.pixelId), maxDailyBudget: b === null ? null : Math.round(b * 100) / 100 } }).catch(() => ({ ok: false as const, error: "Couldn't save. Try again." }));
    setBusy(false);
    if (r.ok) { toast.success("Meta accounts saved"); void refresh(); } else toast.error(r.error);
  };

  const currency = s?.connected ? s.assets.adAccounts.find((a) => a.id === sel.adAccountId)?.currency ?? "" : "";

  return (
    <section className="rounded-sm bg-card p-4 shadow-card sm:col-span-2">
      <h2 className="text-[15px] font-semibold">Meta Ads</h2>
      {s?.connected && s.needsReconnect ? <ReconnectBanner onReconnect={() => void connect()} busy={busy} /> : null}
      {issue ? (
        <div role="alert" className="mt-3 rounded-sm border border-destructive/20 bg-destructive/5 p-3">
          <p className="text-[13px] text-destructive">{issue}</p>
          {result?.step ? <p className="mt-1 text-[12px] text-secondary-text">Step: {result.step}</p> : null}
          <Button className="mt-3" size="sm" variant="outline" disabled={busy} onClick={() => void connect()}>Try again</Button>
        </div>
      ) : null}
      {s === null ? null : !s.configured ? (
        <p className="mt-1 text-[13px] text-secondary-text">Meta connection isn't available yet.</p>
      ) : !s.connected ? (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-secondary-text">Connect your Facebook and Instagram accounts to choose the assets you want to use for ads.</p>
          {!issue ? <Button data-cta="brand-home-meta-connect" disabled={busy} onClick={() => void connect()}>Connect Meta Ads</Button> : null}
        </div>
      ) : (
        <div className="mt-1 space-y-3">
          <p className="text-[13px] text-secondary-text">
            Connected{s.userName ? <> as <span className="text-ap-ink">{s.userName}</span></> : null}.{" "}
            <button className="text-ap-blue hover:underline" onClick={() => void connect()}>Reconnect</button>{" · "}
            <button className="text-ap-blue hover:underline" onClick={() => void disconnect({ data: { workspaceId: getWorkspaceId() } }).then(() => { toast.success("Meta disconnected"); void refresh(); })}>Disconnect</button>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Pick label="Ad account" value={sel.adAccountId} onChange={(v) => setSel({ ...sel, adAccountId: v, pixelId: "" })} options={s.assets.adAccounts.map((a) => ({ id: a.id, name: a.currency ? `${a.name} (${a.currency})` : a.name }))} />
            <Pick label="Facebook Page" value={sel.pageId} onChange={(v) => setSel({ ...sel, pageId: v, instagramId: "" })} options={s.assets.pages} />
            <Pick label="Instagram account" value={sel.instagramId} onChange={(v) => setSel({ ...sel, instagramId: v })} options={instagramForPage(s.assets, sel.pageId)} emptyLabel="No Instagram account linked to this Page" />
            <Pick label="Pixel" value={sel.pixelId} onChange={(v) => setSel({ ...sel, pixelId: v })} options={s.assets.pixels.filter((p) => !sel.adAccountId || p.adAccountId === sel.adAccountId)} />
            <label className="block text-[13px] font-medium">
              Maximum daily budget{currency ? ` (${currency})` : ""}
              {s.isOwner ? (
                <input type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="e.g. 20" className={`${selectCls} mt-1 tabular-nums`} value={sel.budget} onChange={(e) => setSel({ ...sel, budget: e.target.value })} />
              ) : (
                <span className="mt-1 block text-[14px] font-normal tabular-nums">{sel.budget ? `${Number(sel.budget).toFixed(2)}${currency ? ` ${currency}` : ""}` : "Not set"}</span>
              )}
              <span className="mt-1 block text-[12px] font-normal text-secondary-text">{s.isOwner ? "The most Gravity Pants may spend per day on ads you publish." : "Only the account owner can change this."}</span>
            </label>
          </div>
          <div className="flex justify-end"><Button disabled={busy} onClick={() => void onSave()}>Save</Button></div>
        </div>
      )}
    </section>
  );
}

function Pick({ label, value, onChange, options, emptyLabel = "None shared" }: { label: string; value: string; onChange: (v: string) => void; options: { id: string; name: string }[]; emptyLabel?: string }) {
  return (
    <label className="block text-[13px] font-medium">
      {label}
      <select className={`${selectCls} mt-1`} value={value} onChange={(e) => onChange(e.target.value)} disabled={options.length === 0}>
        <option value="">{options.length === 0 ? emptyLabel : "Choose…"}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );
}
