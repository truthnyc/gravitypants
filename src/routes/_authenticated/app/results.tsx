import { useEffect, useRef } from "react";
import { useMe } from "@/lib/stillframe/account";
import { resultsTab, resultsTabKey, resultsSearchSchema } from "@/lib/app-navigation";
import { Button } from "@/components/ui/button";
import { createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { MetaResults } from "@/components/results/MetaResults";
import { OrganicResults } from "@/components/results/OrganicResults";
import { GoogleResults } from "@/components/results/GoogleResults";
import type { RangeValue } from "@/components/results/ResultsBits";
import { TeamChannelsGate } from "@/components/channels/TeamChannelsGate";

export const Route = createFileRoute("/_authenticated/app/results")({
  validateSearch: zodValidator(resultsSearchSchema),
  head: () => ({
    meta: [
      { title: "Results — Gravity Pants" },
      { name: "description", content: "On Team, compare organic views, Meta ads and your connected Google Ads account results." },
      { property: "og:title", content: "Results — Gravity Pants" },
      { property: "og:description", content: "See organic reel views and results from your connected Meta and Google Ads accounts with the Team plan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <TeamChannelsGate title="Results"><ResultsPage /></TeamChannelsGate>,
});

const TABS = [{ id: "organic", label: "Organic" }, { id: "meta", label: "Meta ads" }, { id: "google", label: "Google Ads" }] as const;

function ResultsPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab = resultsTab(s.tab);
  const { data: me } = useMe();
  const restored = useRef<string | null>(null);
  useEffect(() => {
    if (!me || restored.current === me.id) return;
    restored.current = me.id;
    if (!s.tab) {
      let saved = "organic";
      try { saved = resultsTab(localStorage.getItem(resultsTabKey(me.id))); } catch { /* Storage can be unavailable. */ }
      void navigate({ search: (p) => ({ ...p, tab: saved }), replace: true });
    }
  }, [me, navigate, s.tab]);
  useEffect(() => {
    if (!me || !s.tab) return;
    try { localStorage.setItem(resultsTabKey(me.id), resultsTab(s.tab)); } catch { /* Keep navigation usable without storage. */ }
  }, [me, s.tab]);
  const value: RangeValue = { range: ["7", "28", "90", "custom"].includes(s.range) ? s.range : "28", from: s.from, to: s.to };
  const setRange = (v: RangeValue) => {
    const today = new Date().toISOString().slice(0, 10);
    const custom = v.range === "custom";
    void navigate({ search: (p) => ({ ...p, range: v.range, from: custom ? v.from || today : "", to: custom ? v.to || today : "" }), replace: true });
  };
  return (
    <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-10 font-ap text-ap-ink">
      <h1 className="text-[32px] font-semibold tracking-[-0.035em]">Results</h1>
      <p className="mt-1 text-[15px] text-ap-muted">Organic reel views and results from your connected Meta and Google Ads accounts.</p>
      <div role="tablist" aria-label="Results" className="mt-6 flex gap-1 border-b border-ap-hairline">
        {TABS.map((t) => (
          <Button key={t.id} variant="ghost" role="tab" type="button" aria-selected={tab === t.id} onClick={() => void navigate({ search: (p) => ({ ...p, tab: t.id }) })}
            className={`-mb-px border-b-2 px-3 py-2 text-[14px] ${tab === t.id ? "border-ap-blue font-semibold text-ap-ink" : "border-transparent text-ap-muted hover:text-ap-ink"}`}>{t.label}</Button>
        ))}
      </div>
      {tab === "meta"
        ? <MetaResults value={value} campaignId={/^\d{1,30}$/.test(s.campaign) ? s.campaign : null} onRange={setRange} onCampaign={(c) => void navigate({ search: (p) => ({ ...p, campaign: c ?? "" }), replace: true })} />
        : tab === "google"
          ? <GoogleResults value={value} campaignId={/^\d{1,30}$/.test(s.googleCampaign) ? s.googleCampaign : null} onRange={setRange} onCampaign={(c) => void navigate({ search: (p) => ({ ...p, googleCampaign: c ?? "" }), replace: true })} />
          : <OrganicResults value={value} onRange={setRange} />}
    </main>
  );
}
