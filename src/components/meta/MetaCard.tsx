import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { instagramForPage } from "@/lib/meta/meta";
import { ChannelRow, RowButton } from "@/components/channels/ChannelRow";
import { ChannelPanel, ConnectionSection, PanelFacts, PanelSection } from "@/components/channels/ChannelPanel";
import { channelIssues } from "@/lib/channels/labels";
import { metaStatusQuery } from "@/lib/channels/queries";
import { metaBudgetLimit, metaDetail } from "@/lib/channels/status";
import { disconnectMeta, selectMetaAssets, startMetaConnect, type getMetaStatus } from "@/lib/meta/meta.functions";

type Status = Awaited<ReturnType<typeof getMetaStatus>>;
type Connected = Extract<Status, { connected: true }>;
type Sel = { adAccountId: string; pageId: string; instagramId: string; pixelId: string; budget: string };
const selectCls = "h-9 w-full rounded-sm border border-border bg-background px-2 text-[13px]";
const NAME = "Meta Ads";
const saved = (r: Connected): Sel => ({ adAccountId: r.selected.adAccountId ?? "", pageId: r.selected.pageId ?? "", instagramId: r.selected.instagramId ?? "", pixelId: r.selected.pixelId ?? "", budget: r.selected.maxDailyBudget == null ? "" : String(r.selected.maxDailyBudget) });
const same = (a: Sel, b: Sel) => a.adAccountId === b.adAccountId && a.pageId === b.pageId && a.instagramId === b.instagramId && a.pixelId === b.pixelId && (a.budget.trim() === "" ? null : Number(a.budget)) === (b.budget.trim() === "" ? null : Number(b.budget));

export function MetaCard() {
  const q = useQuery(metaStatusQuery());
  const start = useServerFn(startMetaConnect);
  const save = useServerFn(selectMetaAssets);
  const disconnect = useServerFn(disconnectMeta);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState(false);
  const [sel, setSel] = useState<Sel>({ adAccountId: "", pageId: "", instagramId: "", pixelId: "", budget: "" });
  const s = q.data;
  const on: Connected | null = s !== undefined && s.connected === true ? s : null;
  // Choices are loaded when the panel opens and after a save, so a background refresh never wipes what is being edited.
  const openPanel = () => { if (on) setSel(saved(on)); setPanel(true); };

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
    if (r.ok) { toast.success("Meta accounts saved"); const next = await q.refetch(); const d = next.data; if (d !== undefined && d.connected === true) setSel(saved(d)); } else toast.error(r.error);
    setBusy(false);
  };
  const remove = () => {
    if (!window.confirm("Disconnect Meta Ads? Your ads in Meta will not be deleted.")) return;
    setBusy(true);
    void disconnect({ data: { workspaceId: getWorkspaceId() } }).then(() => { toast.success("Meta disconnected"); setPanel(false); void q.refetch(); }).catch(() => toast.error("Couldn't disconnect. Try again.")).finally(() => setBusy(false));
  };

  const problem = on ? channelIssues({ needsReconnect: on.needsReconnect, missingPermissions: on.missingPermissions, ...on.selected }) : null;
  const account = on?.assets.adAccounts.find((x) => x.id === on.selected.adAccountId);
  const page = on?.assets.pages.find((x) => x.id === on.selected.pageId);
  const ig = on?.assets.instagram.find((x) => x.id === on.selected.instagramId);
  const pixel = on?.assets.pixels.find((x) => x.id === on.selected.pixelId);
  const currency = on ? on.assets.adAccounts.find((a) => a.id === sel.adAccountId)?.currency ?? "" : "";
  const detail = on ? metaDetail(account?.name, ig?.name) : "";
  const unavailable = !!s && !s.configured;
  return <>
    <ChannelRow name={NAME} status={q.isPending ? "loading" : q.isError ? "error" : unavailable ? "off" : problem ? "attention" : on ? "on" : "off"} onRetry={() => void q.refetch()}
      detail={q.isError ? "Couldn't check Meta Ads." : unavailable ? "Meta connection isn't available yet." : problem?.message ?? (on ? detail : "Publish reels as Instagram and Facebook ads.")}>
      {!s || unavailable ? null
        : !on ? <RowButton label="Connect" name={NAME} primary data-cta="brand-home-meta-connect" disabled={busy} onClick={() => void connect()} />
        : problem?.action === "connect" ? <><Button variant="ghost" className="min-h-11 lg:min-h-0" aria-label={`Manage ${NAME}`} onClick={openPanel}>Manage</Button><RowButton label={problem.button} name={NAME} primary disabled={busy} onClick={() => void connect()} /></>
        : problem ? <RowButton label={problem.button} name={`for ${NAME}`} primary onClick={openPanel} />
        : <RowButton label="Manage" name={NAME} onClick={openPanel} />}
    </ChannelRow>
    <ChannelPanel open={panel && !!on && !unavailable} onClose={() => setPanel(false)} busy={busy} dirty={!!on && !same(sel, saved(on))} title="Manage Meta Ads" description={`Connected to ${on?.businessName ?? account?.businessName ?? "your Meta business"}.`}>
      {on && <>
        {problem && <p className="text-[13px] text-ap-amber">{problem.message}</p>}
        <PanelSection title="Account"><PanelFacts items={[
          ["Business", on.businessName ?? account?.businessName ?? "Your Meta business"],
          ["Ad account", account ? `${account.name}${account.currency ? ` (${account.currency})` : ""}` : "Not selected"],
          ["Facebook Page", page?.name ?? "Not selected"],
          ["Instagram", ig ? `@${ig.name.replace(/^@/, "")}` : "Not selected"],
          ["Pixel", pixel?.name ?? "None"],
          ["Daily budget limit", <span className="tabular-nums">{metaBudgetLimit(on.selected.maxDailyBudget, account?.currency)}</span>],
        ]} /></PanelSection>
        <PanelSection title="Settings">
          <div className="grid gap-3">
            <Pick label="Ad account" value={sel.adAccountId} onChange={(v) => setSel({ ...sel, adAccountId: v, pixelId: "" })} options={on.assets.adAccounts.map((a) => ({ id: a.id, name: a.currency ? `${a.name} (${a.currency})` : a.name }))} />
            <Pick label="Facebook Page" value={sel.pageId} onChange={(v) => setSel({ ...sel, pageId: v, instagramId: "" })} options={on.assets.pages} />
            <Pick label="Instagram account" value={sel.instagramId} onChange={(v) => setSel({ ...sel, instagramId: v })} options={instagramForPage(on.assets, sel.pageId)} emptyLabel="No Instagram account linked to this Page" />
            <Pick label="Pixel" value={sel.pixelId} onChange={(v) => setSel({ ...sel, pixelId: v })} options={on.assets.pixels.filter((p) => !sel.adAccountId || p.adAccountId === sel.adAccountId)} />
            <label className="block text-[13px] font-medium">
              Maximum daily budget{currency ? ` (${currency})` : ""}
              {on.isOwner ? (
                <input type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="e.g. 20" className={`${selectCls} mt-1 tabular-nums`} value={sel.budget} onChange={(e) => setSel({ ...sel, budget: e.target.value })} />
              ) : (
                <span className="mt-1 block text-[14px] font-normal tabular-nums">{sel.budget ? `${Number(sel.budget).toFixed(2)}${currency ? ` ${currency}` : ""}` : "No daily budget limit set"}</span>
              )}
              <span className="mt-1 block text-[12px] font-normal text-secondary-text">{on.isOwner ? "The most Gravity Pants may spend per day on ads you publish. New ads can't be published until this is set." : "Only the account owner can change this."}</span>
            </label>
          </div>
          <div className="flex justify-end"><Button disabled={busy} onClick={() => void onSave()}>Save</Button></div>
        </PanelSection>
        <ConnectionSection note="Disconnecting does not delete your ads in Meta.">
          <Button variant={problem?.action === "connect" ? "default" : "outline"} disabled={busy} onClick={() => void connect()}>Reconnect</Button>
          <Button variant="outline" disabled={busy} onClick={remove}>Disconnect</Button>
        </ConnectionSection>
      </>}
    </ChannelPanel>
  </>;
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
