import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { FeaturedAdVideo } from "@/components/site/FeaturedAdVideo";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/google-ads")({
  head: () => siteHead({ path: "/google-ads", title: "Turn product photos into Google video ads | Gravity Pants", description: "Make vertical, square and wide video ads from your photos and publish them to YouTube, Shorts, Discover and Gmail through Google Ads. Team plan." }),
  component: GoogleAdsMarketing,
});

const steps: Array<[string, string]> = [
  ["Make your reel.", "Create it in Gravity Pants from your photos and export it as a video."],
  ["Connect Google Ads.", "Sign in with Google, then choose your ad account and YouTube channel."],
  ["Send the reel.", "It's uploaded to YouTube and set up as a paused ad."],
  ["Turn it on.", "Turn it on in Google Ads and watch results in Gravity Pants."],
];
const placements: Array<[string, string]> = [
  ["YouTube Shorts and Feeds", "Vertical 9:16 fills the screen in Shorts and the YouTube feeds."],
  ["In-stream", "Wide 16:9 plays before and during YouTube videos."],
  ["Discover", "Square 1:1 and wide 16:9 appear in the Google app's Discover feed."],
  ["Gmail", "Shown in the Promotions and Social tabs."],
  ["Google Display Network", "Shown on websites and apps that carry Google ads."],
];
const control = [
  "Ads are always created paused. Nothing runs until you turn it on.",
  "We never change budgets you haven't set.",
  "Google bills you directly. Gravity Pants never adds a fee to your ad spend.",
  "Disconnect any time from Channels.",
];
const faq: Array<[string, string]> = [
  ["Which plan includes Google Ads?", "Team. Other plans can still download their reels to use elsewhere."],
  ["Do you charge for ad spend?", "No. Google bills your ad account directly. Gravity Pants never adds a fee to it."],
  ["Why is my reel on YouTube?", "Google requires video ads to come from YouTube, so the reel is uploaded to the channel you chose, as unlisted."],
  ["Can I delete it?", "Yes. Delete the video in YouTube Studio and remove the ad in Google Ads."],
  ["Can I send HTML5 ads?", "Not yet. HTML5 isn't uploaded to Google Ads; send the reel as video instead."],
];

const h2 = "text-[30px] font-semibold leading-[1.1] tracking-[-0.03em] text-site-ink md:text-[40px]";

function Cta() {
  return <Button asChild size="large"><a href="/signup">Make your first reel</a></Button>;
}

function GoogleAdsMarketing() {
  return (
    <SiteShell>
      <div className="font-ap text-site-ink">
        <section className="mx-auto grid max-w-[1120px] items-center gap-12 px-6 py-16 md:grid-cols-[1.2fr_1fr] md:py-24">
          <div>
            <span className="site-eyebrow">Google Ads · Team only</span>
            <h1 className="mt-3 text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] md:text-[56px]">Your photos, running on YouTube.</h1>
            <p className="mt-5 max-w-[560px] text-[18px] leading-[1.5] text-site-secondary">Make a reel in minutes, send it to Google Ads, and it's ready as a paused Demand Gen ad.</p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Cta />
              <Link to="/pricing" className="text-[15px] text-link hover:underline">See plans</Link>
            </div>
          </div>
          <figure className="mx-auto w-full max-w-[300px]">
            <FeaturedAdVideo />
            <figcaption className="mt-4 text-center text-[13px] text-site-secondary">Ready for Shorts and YouTube</figcaption>
          </figure>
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

        <section id="shorts" className="mx-auto max-w-[1120px] scroll-mt-24 px-6 py-16 md:py-20">
          <h2 className={h2}>Where it runs</h2>
          <p className="mt-4 max-w-[720px] text-[17px] leading-[1.5] text-site-secondary">9:16 for Shorts, 1:1 and 16:9 for the rest, all from one export.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {placements.map(([t, d]) => (
              <div key={t} className="rounded border border-ap-hairline bg-ap-card p-6">
                <h3 className="text-[17px] font-semibold">{t}</h3>
                <p className="mt-2 text-[15px] leading-[1.5] text-site-secondary">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-[1120px] px-6">
          <div className="rounded bg-ap-soft-blue p-8 md:p-12">
            <h2 className={h2}>You stay in control</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-2">
              {control.map((c) => <li key={c} className="flex gap-3 text-[16px] leading-[1.5]"><Check size={20} strokeWidth={1.7} className="mt-0.5 shrink-0 text-ap-blue" />{c}</li>)}
            </ul>
            <Link to="/privacy" hash="google-ads" className="mt-8 inline-block text-[15px] text-link hover:underline">How we handle Google data</Link>
          </div>
        </section>

        <section className="mx-auto max-w-[760px] px-6 py-16 md:py-20">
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

        <p className="mx-auto max-w-[1120px] px-6 py-8 text-[12px] text-site-muted">Google, YouTube and Gmail are trademarks of Google LLC. Gravity Pants is not affiliated with or endorsed by Google.</p>
      </div>
    </SiteShell>
  );
}
