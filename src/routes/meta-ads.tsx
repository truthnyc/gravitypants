import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { FeaturedAdVideo } from "@/components/site/FeaturedAdVideo";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { supabase } from "@/integrations/supabase/client";
import { siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/meta-ads")({
  head: () => siteHead({ path: "/meta-ads", title: "Publish reels as Meta ads | Gravity Pants", description: "Turn your Gravity Pants reels into Instagram and Facebook ads. Publish, track and adjust spend from your workspace, with you in control of every dollar." }),
  component: MetaAdsMarketing,
});

const steps: Array<[string, string]> = [
  ["Make your reel.", "Create it in Gravity Pants and export it as a video."],
  ["Connect Meta once.", "Choose your ad account, Facebook Page, Instagram account and pixel. Takes about two minutes."],
  ["Publish as an ad.", "Add it to a campaign you already run or start a new one, write your copy, preview it, and create it paused."],
  ["Go live and adjust.", "Turn it on when you're ready, then track results, pause, change budgets or swap in a fresh reel."],
];
const cards: Array<[string, string]> = [
  ["Publish in a few clicks", "Send any exported reel to Instagram and Facebook placements as a video ad."],
  ["See it before it runs", "Preview your ad as it will appear in Reels and the feed."],
  ["Control spend", "Pause, resume and change daily budgets without opening Ads Manager."],
  ["Keep it fresh", "Swap in a new reel or update the copy when an ad starts to tire."],
  ["Know what's working", "Spend, clicks, purchases and return on ad spend for every reel."],
  ["Sales traced to each reel", "Tracking tags are added to your links automatically, so you can see which reel drove the sale."],
];
const control = [
  "Ads are created paused. Nothing spends until you click Go live.",
  "Only workspace owners can turn ads on or raise a budget.",
  "Set a maximum daily budget your team can't go over.",
  "Meta bills you directly. Your payment method stays on your own Meta ad account; Gravity Pants never handles your ad spend.",
  "Everything you create also appears in your Meta Ads Manager.",
  "Disconnect any time from Channels.",
];
const needs = [
  "A Meta business portfolio with an ad account and a payment method",
  "A Facebook Page, with your Instagram professional account linked to it",
  "Recommended: a Meta pixel on your store, so you can see purchases and return on ad spend",
];
const terms: Array<[string, string]> = [
  ["Spend", "What Meta has charged for your ads."],
  ["Impressions", "How many times your ad was shown."],
  ["Reach", "How many different people saw it."],
  ["Clicks and CTR", "How many people tapped through, and what share of viewers that is."],
  ["CPC", "Your average cost for each click."],
  ["Purchases", "Sales your pixel recorded after someone saw or clicked your ad."],
  ["ROAS", "Return on ad spend, the purchase value earned for every dollar spent."],
];
const faq: Array<[string, string]> = [
  ["Which plan includes Meta Ads?", "Meta connections, publishing, ad management and unified Results are exclusive to Team. Other plans can still download their reels to use elsewhere."],
  ["Does Gravity Pants charge for ad spend?", "No. Meta bills your ad account directly. Gravity Pants never handles your ad budget."],
  ["How long does Meta take to approve an ad?", "Many ads are reviewed within a day, but Meta doesn't guarantee a time and some take longer. You'll see the status on your reel: In review, Active or Rejected."],
  ["What if my ad is rejected?", "You'll see Meta's reason on the reel. Fix the copy or video and submit it again."],
  ["Can I add reels to campaigns I already run?", "Yes. Choose an existing campaign and ad set when you publish."],
  ["Who on my team can spend money?", "Only workspace owners can turn ads on, raise budgets or extend end dates, and never above your maximum daily budget."],
  ["What happens if I disconnect?", "Gravity Pants stops making changes and keeps your past reporting. Ads already running keep running in Meta until you pause them there."],
  ["Which countries and currencies are supported?", "Whatever your Meta ad account supports. Budgets and results show in your ad account's currency."],
];

function useSignedIn() {
  const [s, setS] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setS(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setS(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  return s;
}

function Cta() {
  const signedIn = useSignedIn();
  return signedIn
    ? <Button asChild size="large"><Link to="/app/channels">Connect Meta Ads</Link></Button>
    : <Button asChild size="large"><a href="/signup">Start free</a></Button>;
}

const h2 = "text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-site-ink md:text-[40px]";

function MetaAdsMarketing() {
  return (
    <SiteShell>
      <div className="font-ap text-site-ink">
        <section className="mx-auto grid max-w-[1120px] items-center gap-12 px-6 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
          <div>
            <span className="site-eyebrow">Meta ads · Team only</span>
            <h1 className="mt-3 text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] md:text-[56px]">Turn your reels into Meta ads, without leaving Gravity Pants.</h1>
            <p className="mt-5 max-w-[560px] text-[18px] leading-[1.5] text-site-secondary">Publish to Instagram and Facebook, track what's working and adjust spend, all from the workspace where you made the reel.</p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Cta />
              <a href="#how-it-works" className="text-[15px] text-link hover:underline">See how it works</a>
            </div>
          </div>
          <div className="mx-auto w-[260px] rounded-[36px] bg-site-ink p-2.5 shadow-ap-soft">
            <div className="relative aspect-[9/16] overflow-hidden rounded-[28px] bg-ap-media [&_video]:absolute [&_video]:inset-0 [&_video]:!h-full [&_video]:!w-full [&_video]:object-cover [&>*:first-child]:!absolute [&>*:first-child]:inset-0 [&>*:first-child]:!m-0 [&>*:first-child]:!h-full [&>*:first-child]:!w-full [&>*:first-child]:!max-w-none [&>*:first-child]:!p-0 [&>*:first-child]:!rounded-none">
              <FeaturedAdVideo />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-site-ink/70 to-transparent p-4 pt-12 text-ap-card">
                <p className="text-[12px] font-semibold">yourbrand <span className="font-normal opacity-80">· Sponsored</span></p>
                <p className="mt-1 text-[12px] opacity-90">Made by hand, made to last.</p>
                <span className="mt-3 block rounded-lg bg-ap-card/90 py-1.5 text-center text-[12px] font-semibold text-site-ink">Shop now</span>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 bg-ap-panel py-16 md:py-20">
          <div className="mx-auto max-w-[1120px] px-6">
            <h2 className={h2}>How it works</h2>
            <ol className="mt-10 grid gap-6 md:grid-cols-4">
              {steps.map(([t, d], i) => (
                <li key={t} className="rounded bg-ap-card p-6">
                  <span className="grid size-8 place-items-center rounded-full bg-ap-soft-blue text-[14px] font-semibold tabular-nums text-ap-blue-strong">{i + 1}</span>
                  <h3 className="mt-4 text-[17px] font-semibold">{t}</h3>
                  <p className="mt-2 text-[15px] leading-[1.5] text-site-secondary">{d}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-[1120px] px-6 py-16 md:py-20">
          <h2 className={h2}>What you can do</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map(([t, d]) => (
              <div key={t} className="rounded border border-ap-hairline bg-ap-card p-6">
                <h3 className="text-[17px] font-semibold">{t}</h3>
                <p className="mt-2 text-[15px] leading-[1.5] text-site-secondary">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1120px] px-6">
          <div className="rounded bg-ap-soft-blue p-8 md:p-12">
            <h2 className={h2}>You stay in control of every dollar.</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {control.map((c) => <li key={c} className="flex gap-3 text-[16px] leading-[1.5]"><Check size={20} strokeWidth={1.7} className="mt-0.5 shrink-0 text-ap-blue" />{c}</li>)}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-[1120px] px-6 py-16 md:py-20">
          <div className="max-w-[720px] rounded border border-ap-hairline bg-ap-card p-8">
            <h2 className="text-[26px] font-semibold tracking-[-0.02em]">Before you connect</h2>
            <ul className="mt-5 space-y-3">
              {needs.map((n) => <li key={n} className="flex gap-3 text-[15px] leading-[1.5]"><Check size={18} strokeWidth={1.7} className="mt-0.5 shrink-0 text-ap-green" />{n}</li>)}
            </ul>
            <a href="https://business.facebook.com" target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-[14px] text-link hover:underline">New to Meta ads? Set up your business portfolio</a>
          </div>
        </section>

        <section className="bg-ap-panel py-16 md:py-20">
          <div className="mx-auto max-w-[1120px] px-6">
            <h2 className={h2}>What the numbers mean</h2>
            <dl className="mt-10 grid gap-x-12 gap-y-6 md:grid-cols-2">
              {terms.map(([t, d]) => <div key={t}><dt className="text-[16px] font-semibold">{t}</dt><dd className="mt-1 text-[15px] leading-[1.5] text-site-secondary">{d}</dd></div>)}
            </dl>
            <p className="mt-8 max-w-[720px] text-[14px] leading-[1.5] text-site-muted">Results refresh every night. The last few days can still change as Meta counts late purchases. Without a pixel, you'll see spend and clicks, but not sales.</p>
          </div>
        </section>

        <section className="mx-auto max-w-[760px] px-6 py-16 md:py-20">
          <h2 className={h2}>Your data, your choice</h2>
          <div className="mt-6 space-y-4 text-[16px] leading-[1.55] text-site-secondary">
            <p>When you connect, you choose exactly which ad account, Page, Instagram account and pixel Gravity Pants can use. We don't access anything else.</p>
            <p>We use that access only to create and manage the ads you ask for and to show you their results. Your connection is encrypted, and we never sell or share your data.</p>
            <p>You can remove access at any time, from Channels in Gravity Pants or from Business integrations in Meta Business Suite, and ask us to delete your Meta data.</p>
          </div>
          <div className="mt-6 flex flex-wrap gap-6 text-[15px]">
            <Link to="/privacy" className="text-link hover:underline">Privacy Policy</Link>
            <Link to="/meta-deletion-status" className="text-link hover:underline">Request data deletion</Link>
          </div>
        </section>

        <section className="mx-auto max-w-[760px] px-6 pb-16 md:pb-20">
          <h2 className={h2}>Questions</h2>
          <Accordion type="single" collapsible className="mt-6">
            {faq.map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-left text-[16px]">{q}</AccordionTrigger>
                <AccordionContent className="text-[15px] leading-[1.55] text-site-secondary">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section className="bg-ap-soft-blue py-16 text-center md:py-20">
          <div className="mx-auto max-w-[760px] px-6">
            <h2 className={h2}>Your next reel could be your next ad.</h2>
            <div className="mt-8"><Cta /></div>
          </div>
        </section>

        <p className="mx-auto max-w-[1120px] px-6 py-8 text-[12px] text-site-muted">Meta, Facebook and Instagram are trademarks of Meta Platforms, Inc. Gravity Pants is not affiliated with or endorsed by Meta.</p>
      </div>
    </SiteShell>
  );
}
