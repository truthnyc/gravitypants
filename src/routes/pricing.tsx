import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { CheckoutDialog, type CheckoutTarget } from "@/components/billing/CheckoutDialog";
import { SwitchPlanDialog, type SwitchTarget } from "@/components/billing/SwitchPlan";
import { currentWorkspaceId, isPaid, useBilling, useManageBilling } from "@/lib/stillframe/billing";
import { COMPARE, FAQ, PLAN_LIMITS, SALE_PLANS, SEAT_LINE, REFERRAL_NOTE, TRIAL, YEARLY_LABEL, perReel, priceFor, signupHref, type Billing, type PlanConfig } from "@/lib/stillframe/plans-config";
import { SITE_ORIGIN, siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/pricing")({
  head: () => {
    const head = siteHead({ path: "/pricing", title: "Video Ad Maker Pricing — Gravity Pants", description: "Compare plans for making product video ads." });
    return {
    ...head,
    scripts: [...head.scripts, {
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "@id": `${SITE_ORIGIN}/#software`,
        name: "Gravity Pants",
        applicationCategory: "MultimediaApplication",
        operatingSystem: "Web browser",
        url: `${SITE_ORIGIN}/pricing`,
        offers: [
          { "@type": "Offer", name: TRIAL.name, price: "0", priceCurrency: "USD" },
          ...SALE_PLANS.map((p) => ({ "@type": "Offer", name: `${p.name} plan`, price: String(p.monthly), priceCurrency: "USD", url: `${SITE_ORIGIN}/pricing`, priceSpecification: { "@type": "UnitPriceSpecification", price: String(p.monthly), priceCurrency: "USD", unitCode: "MON" } })),
        ],
      }),
    }],
    };
  },
  component: Pricing,
});

const Tick = () => <Check className="pr-tick" strokeWidth={1.8} aria-label="Included" />;

function CellView({ v }: { v: string | boolean }) {
  if (v === true) return <Tick />;
  if (v === false) return <span className="pr-no" aria-label="Not included">—</span>;
  const [a, b] = v.split("|");
  return <>{a}{b && <><br /><small>{b}</small></>}</>;
}

function Pricing() {
  const [billing, setBilling] = useState<Billing>("monthly");
  const [open, setOpen] = useState<number | null>(0);
  const [checkout, setCheckout] = useState<CheckoutTarget | null>(null);
  const [switching, setSwitching] = useState<SwitchTarget | null>(null);
  const { data: loadedBilling, refetch: loadBilling } = useBilling();
  const manage = useManageBilling();
  const cols = [TRIAL.name, ...SALE_PLANS.map((p) => p.name)];

  // Signed-in users pay right away and the workspace switches to the plan; visitors sign up first.
  async function choose(p: PlanConfig) {
    const ws = await currentWorkspaceId();
    if (!ws) {
      window.location.href = signupHref(p, billing);
      return;
    }
    const key = billing === "yearly" && p.yearly != null ? `${p.id}_yearly` : `${p.id}_monthly`;
    // Billing may still be loading when someone clicks right away: read it before deciding.
    const appBilling = loadedBilling ?? (await loadBilling()).data;
    if (isPaid(appBilling)) {
      // A plan paid for here switches in place with a prorated charge; covered or staff-granted plans use Manage Billing.
      const own = !!appBilling?.stripe_subscription_id && !appBilling.inherited && !(appBilling as { comp?: boolean }).comp;
      return own ? setSwitching({ priceId: key, name: p.name, ws }) : void manage();
    }
    setCheckout({ priceId: key, ws });
  }

  return (
    <SiteShell>
      <div className="pricing-page">
        <section className="pr-hero">
          <span className="site-eyebrow">Pricing</span>
          <h1>Make your first reel.<br /><span>Choose a plan when you're ready.</span></h1>
          <p className="site-lede">The first one is on us, with no watermark and no card, and no time limit. Paid plans add more exports and never add a watermark.</p>
          <div role="group" aria-label="Billing period" className="pr-switch">
            {(["monthly", "yearly"] as const).map((b) => (
              <button key={b} className={billing === b ? "on" : ""} aria-pressed={billing === b} onClick={() => setBilling(b)}>
                {b === "monthly" ? "Monthly" : <>Yearly · <em>{YEARLY_LABEL}</em></>}
              </button>
            ))}
          </div>
        </section>

        <section className="pr-tiers">
          <div className={SALE_PLANS.length >= 3 ? "pr-grid pr-grid-4" : "pr-grid"}>
            <article className="pr-tier">
              <div className="pr-tier-top"><h3>{TRIAL.name}</h3><p>Your first reel on us, no watermark, no time limit.</p></div>
              <div className="pr-price"><b>$0</b><span>no card needed</span></div>
              <span className="pr-note">No time limit. Your ads stay saved.</span>
              <span className="pr-reel">&nbsp;</span>
              <Link to="/signup" data-cta="make-first-reel" className="pr-btn sec full">Make your first reel</Link>
              <ul>{["First export with no watermark", `${TRIAL.exports - TRIAL.cleanExports} more watermarked exports`, "Vertical 9:16, Portrait 4:5, Square 1:1, Wide 5:4, Landscape 16:9 and custom", "MP4 and GIF", "Brand settings: logo, colors, fonts", "Templates", `${PLAN_LIMITS.free.linkDrafts} product-link AI draft`].map((f) => <li key={f}><Tick /><span>{f}</span></li>)}</ul>
            </article>
            {SALE_PLANS.map((p) => {
              const pr = priceFor(p, billing);
              return (
                  <article key={p.id} className="pr-tier">
                  <div className="pr-tier-top"><h3>{p.name}</h3><p>{p.tagline}</p></div>
                  <div className="pr-price"><b>{pr.price}</b><span>{pr.per}</span></div>
                  <span className="pr-note">{pr.note}</span>
                  <span className="pr-reel">{perReel(p)} per reel</span>
                  <button type="button" data-cta={`choose-${p.id.replace(/_yearly$/, "")}`} onClick={() => void choose(p)} className="pr-btn sec full">Choose {p.name}</button>
                  <ul>{p.features.map((f) => <li key={f}><Tick /><span>{f}</span></li>)}</ul>
                </article>
              );
            })}
          </div>
          <p className="pr-fine">Prices in USD. Taxes may apply. One export is one reel, whatever the number of formats and files. Export counts reset on each billing date. Run out often? Moving up a plan costs less per reel. For a one-off busy month, paid plans can add a pack: 5 exports for $25, 10 for $45 or 20 for $80. Packs never expire. Registered nonprofits get 10% off. Need more seats on Team? {SEAT_LINE}.</p>
          <p className="pr-refer" data-testid="pricing-referral"><b>Give a reel, get a reel.</b> {REFERRAL_NOTE.replace(/^Give a reel, get a reel\. /, "")}</p>
        </section>

        <section className="pr-compare">
          <h2 className="site-h2">Compare plans</h2>
          <table className="pr-cmp">
            <thead><tr><th scope="col"><span className="sr-only">Feature</span></th>{cols.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {COMPARE.flatMap((g) => [
                <tr key={g.group} className="grp"><th colSpan={cols.length + 1} scope="colgroup">{g.group}</th></tr>,
                ...g.rows.map((r) => (
                  <tr key={g.group + r.label}><th scope="row">{r.href ? <a href={r.href}>{r.label}</a> : r.label}</th>{r.cells.map((c, i) => <td key={i}><CellView v={c} /></td>)}</tr>
                )),
              ])}
            </tbody>
          </table>
          <div className="pr-cmp-cards">
            {cols.map((c, i) => (
              <div key={c} className="pr-cmp-card">
                <h3>{c}</h3>
                {COMPARE.map((g) => (
                  <div key={g.group}>
                    <small>{g.group}</small>
                    <ul>{g.rows.map((r) => <li key={r.label}><span>{r.href ? <a href={r.href}>{r.label}</a> : r.label}</span><span><CellView v={r.cells[i] ?? ""} /></span></li>)}</ul>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <section className="pr-faq">
          <div className="pr-faq-head"><h2 className="site-h2">Questions</h2><p className="site-lede">Something else? <a href="mailto:help@gravitypants.com" data-cta="pricing-get-in-touch">Get in touch</a>.</p></div>
          <div>
            {FAQ.map((f, i) => (
              <div key={f.q} className="pr-faq-item">
                <button aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  <span>{f.q}</span><span className={`pr-pl${open === i ? " open" : ""}`} aria-hidden="true">+</span>
                </button>
                {open === i && <p>{f.a}{f.href && <><br /><Link to={f.href} className="mt-3 inline-block font-semibold text-site-primary underline underline-offset-4">Read the referral guide →</Link></>}</p>}
              </div>
            ))}
          </div>
        </section>

        <section className="pr-cta">
          <div>
            <h2 className="site-h2">See it with your own photos first.</h2>
            <p className="site-lede">No watermark on your first reel, no card, no clock.</p>
            <div className="pr-cta-actions"><Link to="/signup" data-cta="make-first-reel" className="pr-btn pri big">Make your first reel</Link><Link to="/examples" data-cta="see-examples" className="pr-btn sec big white">See examples</Link></div>
          </div>
        </section>
      </div>
      <CheckoutDialog checkout={checkout} onClose={() => setCheckout(null)} />
      <SwitchPlanDialog target={switching} onClose={() => setSwitching(null)} />
    </SiteShell>
  );
}
