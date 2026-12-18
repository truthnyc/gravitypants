import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Check } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { CheckoutDialog, type CheckoutTarget } from "@/components/billing/CheckoutDialog";
import { currentWorkspaceId, isPaid, useBilling } from "@/lib/stillframe/billing";
import { siteHead } from "@/lib/site/seo";
import { COUPONS, cardRows, planById } from "@/lib/stillframe/plans-config";

const starter = planById("starter");
const offer = COUPONS.founding;
const yearly = starter.yearly ?? 0;
const price = yearly - offer.amountOff;

export const Route = createFileRoute("/founding")({
  head: () => {
    // A private offer link: kept out of search results and without a page cover.
    const head = siteHead({ path: "/founding", title: "Founding member offer — Gravity Pants", description: `Founding members get ${starter.name} for $${price} a year, for as long as they stay.`, noindex: true });
    return { ...head, meta: head.meta.filter((tag) => !("property" in tag && (tag.property === "og:image" || tag.property === "og:image:alt")) && !("name" in tag && tag.name === "twitter:image")) };
  },
  component: FoundingPage,
});

function FoundingPage() {
  const { data: billing } = useBilling();
  const [checkout, setCheckout] = useState<CheckoutTarget | null>(null);
  const paid = isPaid(billing);

  async function claim() {
    const ws = await currentWorkspaceId();
    if (!ws) {
      window.location.href = "/signup?redirect=%2Ffounding";
      return;
    }
    setCheckout({ priceId: offer.priceId, ws, offer: "founding" });
  }

  return (
    <SiteShell>
      <main className="mx-auto max-w-[1120px] px-5 md:px-8 lg:px-16">
        <section className="pb-16 pt-12 md:pb-24 md:pt-20">
          <p className="text-[15px] font-semibold text-site-eyebrow">Founding member</p>
          <h1 className="mt-4 max-w-[800px] text-[40px] font-semibold leading-[1.1] text-site-ink md:text-[64px]">
            {starter.name} for <span className="nums">${price}</span> a year.
          </h1>
          <p className="mt-6 max-w-[680px] text-[18px] leading-relaxed text-site-secondary nums">
            The first {offer.maxRedemptions} members get ${offer.amountOff} off {starter.name} billed yearly, every year, for as long as they stay. The regular price is ${yearly} a year.
          </p>
          <ul className="mt-8 grid max-w-[680px] gap-2 sm:grid-cols-2">
            {cardRows(starter.card).filter((r) => r.kind === "item").map(({ text: f }) => (
              <li key={f} className="flex items-start gap-2 text-[15px] text-site-ink"><Check className="mt-0.5 size-4 shrink-0 text-site-primary" strokeWidth={1.7} />{f}</li>
            ))}
          </ul>
          <div className="mt-9 flex flex-col items-start gap-3 sm:flex-row">
            {paid ? (
              <Button asChild variant="site" size="site"><Link to="/app/account/billing">You already have a plan</Link></Button>
            ) : (
              <Button variant="site" size="site" data-cta="founding-claim" onClick={() => void claim()}>Become a founding member</Button>
            )}
            <Button asChild variant="siteSecondary" size="site"><Link to="/pricing">See all plans</Link></Button>
          </div>
          <p className="mt-4 text-[14px] text-site-secondary">
            {paid ? "The founding offer is for new subscriptions." : "The discount shows at checkout. Cancel anytime from Account → Billing."}
          </p>
        </section>
      </main>
      <CheckoutDialog checkout={checkout} onClose={() => setCheckout(null)} />
    </SiteShell>
  );
}
