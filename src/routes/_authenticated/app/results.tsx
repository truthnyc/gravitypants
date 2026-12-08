import { createFileRoute } from "@tanstack/react-router";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { MetaResults } from "@/components/results/MetaResults";
import { OrganicResults } from "@/components/results/OrganicResults";
import type { RangeValue } from "@/components/results/ResultsBits";

const search = z.object({
  tab: fallback(z.string(), "organic").default("organic"),
  range: fallback(z.string(), "28").default("28"),
  campaign: fallback(z.string(), "").default(""),
  from: fallback(z.string(), "").default(""),
  to: fallback(z.string(), "").default(""),
});

export const Route = createFileRoute("/_authenticated/app/results")({
  validateSearch: zodValidator(search),
  head: () => ({
    meta: [
      { title: "Results — Gravity Pants" },
      { name: "description", content: "Organic views and Meta ad results for your reels, side by side." },
      { property: "og:title", content: "Results — Gravity Pants" },
      { property: "og:description", content: "See how your reels perform on Aimanté, your product pages and Meta ads." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResultsPage,
});

const TABS = [{ id: "organic", label: "Organic" }, { id: "meta", label: "Meta ads" }] as const;

function ResultsPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab = s.tab === "meta" ? "meta" : "organic";
  const value: RangeValue = { range: ["7", "28", "90", "custom"].includes(s.range) ? s.range : "28", from: s.from, to: s.to };
  const setRange = (v: RangeValue) => {
    const today = new Date().toISOString().slice(0, 10);
    const custom = v.range === "custom";
    void navigate({ search: (p) => ({ ...p, range: v.range, from: custom ? v.from || today : "", to: custom ? v.to || today : "" }), replace: true });
  };
  return (
    <main className="mx-auto max-w-[1100px] px-5 py-10 font-ap text-ap-ink">
      <h1 className="text-[32px] font-semibold tracking-[-0.035em]">Results</h1>
      <p className="mt-1 text-[15px] text-ap-muted">How your reels perform, from Aimanté and your product pages to Facebook and Instagram ads.</p>
      <div role="tablist" aria-label="Results" className="mt-6 flex gap-1 border-b border-ap-hairline">
        {TABS.map((t) => (
          <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => void navigate({ search: (p) => ({ ...p, tab: t.id }) })}
            className={`-mb-px border-b-2 px-3 py-2 text-[14px] ${tab === t.id ? "border-ap-blue font-semibold text-ap-ink" : "border-transparent text-ap-muted hover:text-ap-ink"}`}>{t.label}</button>
        ))}
      </div>
      {tab === "meta"
        ? <MetaResults value={value} campaignId={/^\d{1,30}$/.test(s.campaign) ? s.campaign : null} onRange={setRange} onCampaign={(c) => void navigate({ search: (p) => ({ ...p, campaign: c ?? "" }), replace: true })} />
        : <OrganicResults value={value} onRange={setRange} />}
    </main>
  );
}
