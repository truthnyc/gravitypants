import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { instagramForPage, metaConnectIssue, type MetaConnectSearch } from "@/lib/meta/meta";
import { ChannelCard } from "@/components/channels/ChannelCard";
import { ResultBanner } from "@/components/channels/ResultBanner";
import { channelIssues } from "@/lib/channels/labels";
import { disconnectMeta, getMetaStatus, selectMetaAssets, startMetaConnect } from "@/lib/meta/meta.functions";

type Status = Awaited<ReturnType<typeof getMetaStatus>>;
const selectCls = "h-9 w-full rounded-sm border border-border bg-background px-2 text-[13px]";

export function MetaCard({ result, onStatus }: { result?: MetaConnectSearch; onStatus?: (connected: boolean) => void }) {
  const status = useServerFn(getMetaStatus);
  const start = useServerFn(startMetaConnect);
  const save = useServerFn(selectMetaAssets);
  const disconnect = useServerFn(disconnectMeta);
  const [s, setS] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [sel, setSel] = useState({ adAccountId: "", pageId: "", instagramId: "", pixelId: "", budget: "" });
  const issue = result?.meta && result.meta !== "connected" ? metaConnectIssue(result.meta, result.step) : null;
  const refresh = () => status({ data: { workspaceId: getWorkspaceId() } }).then((r) => {
    setS(r);
    onStatus?.(r.connected);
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

  const problem = s?.connected ? channelIssues({ needsReconnect: s.needsReconnect, missingPermissions: s.missingPermissions, ...s.selected }) : null;
  return (
    <>
      {result?.meta && <ResultBanner success={result.meta === "connected"} message={result.meta === "connected" ? "Meta Ads connected." : issue ?? "Meta connection was cancelled."} step={result.step} onRetry={() => void connect()} busy={busy} />}
      <ChannelCard name="Meta Ads" connected={s?.connected ?? false} attention={!!problem} loading={!s} description="Publish reels as Instagram and Facebook ads.">
      {s === null ? null : !s.configured ? (
        <p className="mt-1 text-[13px] text-secondary-text">Meta connection isn't available yet.</p>
      ) : !s.connected ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button data-cta="brand-home-meta-connect" disabled={busy} onClick={() => void connect()}>Connect Meta Ads</Button>
        </div>
      ) : (
        <div className="mt-1 space-y-3">
          <MetaSummary status={s} />
          {problem && <div className="text-[13px] text-ap-amber"><p>{problem.message}</p><Button className="mt-2" size="sm" variant="outline" disabled={busy} onClick={() => problem.action === "connect" ? void connect() : setEditing(true)}>{problem.button}</Button></div>}
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => setEditing((e) => !e)} aria-expanded={editing}>{editing ? "Close" : "Edit"}</Button>
            <Button variant="ghost" disabled={busy} onClick={() => void connect()}>Reconnect</Button>
            <Button variant="ghost" disabled={busy} onClick={() => { if (window.confirm("Disconnect Meta Ads? Your ads in Meta will not be deleted.")) void disconnect({ data: { workspaceId: getWorkspaceId() } }).then(() => { toast.success("Meta disconnected"); setEditing(false); void refresh(); }).catch(() => toast.error("Couldn't disconnect. Try again.")); }}>Disconnect</Button>
          </div>
          {editing && <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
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
          </>}
        </div>
      )}
    </ChannelCard>
    </>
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

function MetaSummary({ status: s }: { status: Extract<Status, { connected: true }> }) {
  const a = s.assets.adAccounts.find((x) => x.id === s.selected.adAccountId);
  const page = s.assets.pages.find((x) => x.id === s.selected.pageId);
  const ig = s.assets.instagram.find((x) => x.id === s.selected.instagramId);
  const px = s.assets.pixels.find((x) => x.id === s.selected.pixelId);
  const cap = s.selected.maxDailyBudget;
  const budget = cap == null ? "Not set" : new Intl.NumberFormat(undefined, { style: "currency", currency: a?.currency ?? "USD", maximumFractionDigits: 2 }).format(cap);
  return <p className="break-words text-[13px] leading-relaxed text-secondary-text">Connected to {s.businessName ?? a?.businessName ?? "your Meta business"} · Ad account {a?.name ?? "not selected"}{a?.currency ? ` (${a.currency})` : ""} · Page {page?.name ?? "not selected"} · {ig ? `@${ig.name.replace(/^@/, "")}` : "Instagram not selected"} · Pixel {px?.name ?? "none"} · <span className="tabular-nums">Max {budget}{cap != null ? "/day" : ""}</span></p>;
}
