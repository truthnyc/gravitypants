import { SHOPIFY_LISTING_URL } from "@/lib/shopify/listing";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { CheckoutDialog, type CheckoutTarget } from "@/components/billing/CheckoutDialog";
import { SwitchPlanDialog, type SwitchTarget } from "@/components/billing/SwitchPlan";
import { currentWorkspaceId, useBilling, useManageBilling } from "@/lib/stillframe/billing";
import { planChoice } from "@/lib/stillframe/plan-choice";
import { ADDONS, COMPARE, FAQ, FREE_CARD, PRICING_DESCRIPTION, SALE_PLANS, REFERRAL_NOTE, cardRows, pricingOffers, TRIAL, YEARLY_LABEL, perReel, priceFor, signupHref, type Billing, type PlanCard, type PlanConfig } from "@/lib/stillframe/plans-config";
import { SITE_ORIGIN, siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/pricing")({
  head: () => {
    const head = siteHead({ path: "/pricing", title: "Video Ad Maker Pricing — Gravity Pants", description: PRICING_DESCRIPTION });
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
        offers: pricingOffers(`${SITE_ORIGIN}/pricing`),
      }),
    }],
    };
  },
  component: Pricing,
});

const Tick = () => <Check className="pr-tick" strokeWidth={1.8} aria-label="Included" />;

function CardList({ card }: { card: PlanCard }) {
  return (
    <>
      {card.lead && <p className="pr-lead">{card.lead}</p>}
      <ul>
        {cardRows(card).map((r) => (r.kind === "plus" ? <li key={r.text} className="pr-plus">{r.text}</li> : <li key={r.text}><Tick /><span>{r.text}</span></li>))}
      </ul>
    </>
  );
}

function CellView({ v, explicit = false }: { v: string | boolean; explicit?: boolean }) {
  if (v === true) return <Tick />;
  if (v === false) return <span className={explicit ? "pr-not-included" : "pr-no"} aria-label="Not included">{explicit ? "Not included" : "—"}</span>;
  const [a, b] = v.split("|");
  return <>{a}{b && <><br /><small>{b}</small></>}</>;
}

function Pricing() {
  const [billing, setBilling] = useState<Billing>("monthly");
  const [open, setOpen] = useState<number | null>(null);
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
    // One shared rule: switch a plan paid for here, check out when nothing is paid yet (a staff-granted plan included), otherwise Manage Billing.
    const next = planChoice(appBilling);
    if (next === "switch") return setSwitching({ priceId: key, name: p.name, ws });
    if (next === "manage") return void manage();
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
              <div className="pr-price"><b>$0</b><span>No card needed</span></div>
              <span className="pr-note">No time limit. Your ads stay saved.</span>
              <span className="pr-reel">&nbsp;</span>
              <Link to="/signup" data-cta="make-first-reel" className="pr-btn out full">Make your first reel</Link>
              <CardList card={FREE_CARD} />
            </article>
            {SALE_PLANS.map((p) => {
              const pr = priceFor(p, billing);
              return (
                  <article key={p.id} className={p.badge ? "pr-tier pop" : "pr-tier"}>
                  {p.badge && <span className="pr-badge">{p.badge}</span>}
                  <div className="pr-tier-top"><h3>{p.name}</h3><p>{p.tagline}</p></div>
                  <div className="pr-price"><b>{pr.price}</b><span>{pr.per}</span></div>
                  <span className="pr-note">{pr.note}</span>
                  <span className="pr-reel">{perReel(p)} per reel</span>
                  <button type="button" data-cta={`choose-${p.id.replace(/_yearly$/, "")}`} onClick={() => void choose(p)} className="pr-btn pri full">Choose {p.name}</button>
                  <CardList card={p.card} />
                </article>
              );
            })}
          </div>
          <div className="pr-refer">
            <a href={SHOPIFY_LISTING_URL} target="_blank" rel="noopener" aria-label="Add to Shopify (opens in a new tab)" className="pr-btn sec">Add to Shopify</a>
            <p>Plans bought in the Shopify app are billed by Shopify and are separate from website plans.</p>
          </div>
          <div className="pr-addons" data-testid="pricing-addons">
            <h2>Add-ons</h2>
            <dl>{ADDONS.map((a) => <div key={a.title}><dt>{a.title}</dt><dd>{a.text}</dd></div>)}</dl>
          </div>
          <p className="pr-fine">Prices in USD. Taxes may apply. One export is one reel, whatever the number of formats and files. Export counts reset on each billing date.</p>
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
                    <ul>{g.rows.map((r) => <li key={r.label}><span>{r.href ? <a href={r.href}>{r.label}</a> : r.label}</span><span><CellView v={r.cells[i] ?? ""} explicit /></span></li>)}</ul>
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
                <button id={`pricing-faq-question-${i}`} aria-expanded={open === i} aria-controls={`pricing-faq-answer-${i}`} onClick={() => setOpen(open === i ? null : i)}>
                  <span>{f.q}</span><span className={`pr-pl${open === i ? " open" : ""}`} aria-hidden="true">+</span>
                </button>
                <p id={`pricing-faq-answer-${i}`} role="region" aria-labelledby={`pricing-faq-question-${i}`} hidden={open !== i}>{f.a}{f.href && <><br /><Link to={f.href} className="mt-3 inline-block font-semibold text-site-primary underline underline-offset-4">Read the referral guide →</Link></>}</p>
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
