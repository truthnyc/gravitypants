import { useEffect, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PLAN_LIMITS, SEAT_ADDON } from "@/lib/stillframe/plans-config";
import { SiteShell } from "@/components/site/SiteShell";
import { FAQ } from "@/lib/stillframe/plans-config";
import { Button } from "@/components/ui/button";
import { siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/help")({
  head: () => siteHead({ path: "/help", title: "Help & FAQ – Making Video Ads from Photos | Gravity Pants", description: "Help with MP4, GIF and HTML5 exports: Vertical 9:16, Portrait 4:5 for Instagram, Facebook and LinkedIn feeds, Square 1:1, Landscape 16:9, Wide 5:4 and custom sizes." }),
  component: HelpPage,
});

const guides = [
  { q: "How do I make my first reel?", a: "Create your account, begin a new reel and choose three to five photos. Gravity Pants puts them into a reel. Tap the words, colors or movement to make changes, then export your files." },
  { q: "Where do my exports go?", a: "Every finished export appears on the Export page under Exports and stays available to download for 30 days." },
  { q: "What counts as one export?", a: "One export is one reel, however many formats and files it produces. Export counts reset on each billing date." },
  { q: "Can I use my own fonts and logo?", a: "Yes. Add your logo, colors and fonts to a brand kit, then use it when you make a new ad. Every Google Font is included on all plans." },
  { q: "How do I work with my team?", a: `The Team plan lets you invite ${PLAN_LIMITS.team.seats - 1} teammates with shared brand kits, shared templates and ${PLAN_LIMITS.team.exports} exports a month shared across the workspace. Extra seats are $${SEAT_ADDON.monthly.price}/month each. Invite people from Account → Team.` },
  { q: `What if I need more than ${PLAN_LIMITS.starter.exports} exports on Starter?`, a: `Making more than ${PLAN_LIMITS.starter.exports} reels a month? Add an export pack, or move to Team for ${PLAN_LIMITS.team.exports} shared exports plus publishing to Shopify, Klaviyo, Meta and Google Ads.` },
  { q: "Which plans include Aimanté insights and named brand kits?", a: "Starter and Team include Aimanté insights. Starter has 1 named brand kit; Team has unlimited." },
  { q: "How much storage do I get?", a: `Free includes ${PLAN_LIMITS.free.storageGb} GB, Starter ${PLAN_LIMITS.starter.storageGb} GB and Team ${PLAN_LIMITS.team.storageGb} GB.` },
  { q: "How do I change or cancel my plan?", a: "Go to Account → Billing to switch plans, update your card or cancel. Changes start right away; cancellations keep your access until the end of the paid period." },
];

const videoAds = [
  { q: "Can I make a video ad from product photos?", a: "Yes. That is what Gravity Pants is for. Choose three to five product photos and it builds a short video ad with movement, transitions, your text and your logo. You can change any part before exporting." },
  { q: "Which formats do I get for Instagram, TikTok and Facebook?", a: "Choose Vertical 9:16 for Reels, TikTok and Stories; Portrait 4:5, recommended for Instagram, Facebook and LinkedIn feeds; Square 1:1 for square feed posts; Landscape 16:9 for YouTube, websites and email; and Wide 5:4 for websites, Facebook and LinkedIn feeds. You can also export a custom size. Each selected shape produces one file per chosen file type: MP4, GIF or HTML5." },
  { q: "Should I export an MP4 or a GIF?", a: "Use MP4 for social media ads and anywhere video plays. Use an animated GIF for email newsletters and places that do not play video. Use HTML5 for display ads on websites and apps. Gravity Pants makes all three from the same ad, and they look the same." },
  { q: "Do I need video editing experience?", a: "No. Gravity Pants starts with a finished reel instead of an empty timeline. Tap the words, colors, photo framing or movement to change them." },
  { q: "Can my video ads match my brand?", a: "Yes. Save your logo, colors and fonts in a brand kit and every new ad starts with them. You can also add a light and a dark version of your logo and pick which one shows on each frame." },
  { q: "Can I try it before paying?", a: "Yes. Every account starts on the Free plan, with no time limit and no card. Your first export has no watermark, and you get 5 more exports with a small Gravity Pants mark. Free also includes one AI draft from a product link; AI headline suggestions need a paid plan. Your reels and brand kit stay saved, and a reel on Aimanté stays live." },
];

type HelpItem = { q: string; a: ReactNode; id?: string; href?: "/referrals" };
const helpLink = "font-semibold text-site-primary underline underline-offset-4";
const GOOGLE_PAUSED = "Can a Google ad go live by mistake?";

/** Opens the answer an in-page link points at, so the visitor lands on the open article. */
function openArticle(id: string) {
  const el = document.getElementById(id);
  if (el instanceof HTMLDetailsElement) el.open = true;
}

/** Google Ads articles, shown with the plan questions and each reachable by its own anchor. */
const googleArticles: HelpItem[] = [
  { id: "connect-google-ads", q: "How do I connect Google Ads?", a: "On the Team plan, open Channels and choose Connect Google Ads. Sign in with Google, then choose your ad account and YouTube channel. You need admin or standard access to the Google Ads account." },
  { id: "google-ad-paused", q: GOOGLE_PAUSED, a: "No. Every campaign and ad is created paused. It only runs when you turn it on in Google Ads or press “Turn on” in Gravity Pants and confirm the budget." },
  { id: "reel-on-youtube", q: "Why does my reel appear on my YouTube channel?", a: "Google Ads video ads must come from YouTube, so we upload the reel to the channel you chose, as unlisted where Google allows. You can delete it in YouTube Studio." },
  { id: "disconnect-google-ads", q: "How do I disconnect Google Ads and delete my data?", a: <>Open Channels → Google Ads → Disconnect, or remove Gravity Pants at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer" className={helpLink}>myaccount.google.com/permissions</a>. We delete the token immediately and the rest within 30 days. <Link to="/privacy" hash="google-ads" className={helpLink}>How we handle Google data</Link></> },
];

const faqItems: HelpItem[] = FAQ.flatMap((item): HelpItem[] => {
  if (item.q === GOOGLE_PAUSED) return googleArticles;
  if (item.q === "Can a Meta ad go live by mistake?") return [{ ...item, a: <>{item.a} <a href="#google-ad-paused" onClick={() => openArticle("google-ad-paused")} className={helpLink}>Can a Google ad go live by mistake?</a></> }];
  return [item];
});

function HelpPage() {
  // A link straight to an article (for example /help#connect-google-ads) arrives with it open.
  useEffect(() => { if (window.location.hash) openArticle(window.location.hash.slice(1)); }, []);
  return (
    <SiteShell>
      <section className="mx-auto max-w-[1248px] px-5 pb-20 pt-16 md:px-8 md:pt-24 lg:px-16 xl:px-24">
        <p className="text-[15px] font-semibold text-site-eyebrow">Help center</p>
        <h1 className="mt-3 max-w-[720px] text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-site-ink md:text-[64px] md:tracking-[-0.035em]">How can we help?</h1>
        <p className="mt-5 max-w-[620px] text-[17px] leading-[1.45] text-site-secondary md:text-[21px]">Find answers about making ads, exporting files, plans and billing. If you still need help, send us a message and a person will reply.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild variant="site" size="site"><a href="mailto:help@gravitypants.com">Contact support</a></Button>
          <Button asChild variant="siteSecondary" size="site"><Link to="/pricing">See pricing</Link></Button>
        </div>
      </section>

      <section className="mx-auto max-w-[1248px] px-5 pb-20 md:px-8 lg:px-16 xl:px-24">
        <h2 className="text-[28px] font-semibold tracking-[-0.02em] text-site-ink md:text-[40px]">Getting started</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {guides.map((item) => (
            <div key={item.q} className="rounded-[24px] bg-site-panel p-6 md:p-8">
              <h3 className="text-[17px] font-semibold text-site-ink">{item.q}</h3>
              <p className="mt-2 text-[15px] leading-[1.5] text-site-secondary">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1248px] px-5 pb-20 md:px-8 lg:px-16 xl:px-24">
        <h2 className="text-[28px] font-semibold tracking-[-0.02em] text-site-ink md:text-[40px]">Making video ads from photos</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {videoAds.map((item) => (
            <div key={item.q} className="rounded-[24px] bg-site-panel p-6 md:p-8">
              <h3 className="text-[17px] font-semibold text-site-ink">{item.q}</h3>
              <p className="mt-2 text-[15px] leading-[1.5] text-site-secondary">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1248px] px-5 pb-20 md:px-8 lg:px-16 xl:px-24">
        <h2 className="text-[28px] font-semibold tracking-[-0.02em] text-site-ink md:text-[40px]">HTML5 ads</h2>
        <p className="mt-4 max-w-[680px] text-[15px] leading-[1.5] text-site-secondary">Turn the same ad into an HTML5 banner for display advertising: a zip with the banner and a click-through link, in your ad's main size, ready to upload to an ad platform. It comes from the same edit as your MP4 and GIF.</p>
        <p className="mt-4"><Link to="/html5-ads" data-cta="help-html5-guide" className="text-[15px] font-semibold text-site-primary underline underline-offset-4">How to make and use an HTML5 ad</Link></p>
      </section>

      <section className="mx-auto max-w-[1248px] px-5 pb-24 md:px-8 lg:px-16 xl:px-24">
        <h2 className="text-[28px] font-semibold tracking-[-0.02em] text-site-ink md:text-[40px]">Frequently asked questions</h2>
        <div className="mt-8 flex flex-col gap-3">
          {faqItems.map((item) => (
            <details key={item.q} id={item.id} className="group scroll-mt-24 rounded-[16px] bg-site-panel px-6 py-5">
              <summary className="cursor-pointer list-none text-[17px] font-semibold text-site-ink">{item.q}</summary>
              <p className="mt-3 text-[15px] leading-[1.5] text-site-secondary">{item.a}</p>
              {item.href && <Link to={item.href} className="mt-3 inline-block text-[15px] font-semibold text-site-primary underline underline-offset-4">Read the referral guide →</Link>}
            </details>
          ))}
        </div>
        <p className="mt-10 text-[15px] text-site-secondary">Still stuck? Email <a href="mailto:help@gravitypants.com" className="text-site-primary">help@gravitypants.com</a> — Team customers get priority replies within 6 hours, everyone else within 24 hours.</p>
      </section>
    </SiteShell>
  );
}
