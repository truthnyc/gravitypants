import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/privacy")({
  head: () => siteHead({ path: "/privacy", title: "Privacy policy — Gravity Pants", description: "How Gravity Pants collects, uses and protects your data." }),
  component: PrivacyPage,
});

const sections: { h: string; body: string[] }[] = [
  {
    h: "What we collect",
    body: [
      "Account details: your name and email address when you sign up.",
      "Your content: the photos you upload and the ads, brand kits and templates you create. These belong to you.",
      "Billing details: payments are handled by our payment provider; we never see or store your full card number.",
      "Usage basics: which features you use and technical logs that keep the service running and secure.",
      "Directory greetings: when hosting location information is unavailable, GeoJS estimates your country and city from your internet connection. Open-Meteo supplies weather for that approximate area. We do not request device location access or save your location to your account; these services receive the connection or approximate area needed for their lookup.",
    ],
  },
  {
    h: "How we use it",
    body: [
      "To provide the service: storing your photos and ads, rendering your exports, and keeping your account working.",
      "To bill you correctly and enforce plan limits.",
      "To reply when you contact support.",
      "To send service emails such as sign-up confirmation, password reset, receipts and trial reminders. You can opt out of anything that isn't essential.",
    ],
  },
  {
    h: "What we never do",
    body: [
      "We never sell your data.",
      "We never use your photos or finished reels to advertise our own product without your written permission.",
      "We never claim ownership of your content.",
    ],
  },
  {
    h: "Where your data lives",
    body: [
      "Your photos, ads and exports are stored privately in your workspace. Only you and the people you invite to your workspace can see them. Gravity Pants staff can only access your content when you open a support request, and every such access is logged.",
      "Exports are kept for 30 days and then deleted automatically.",
    ],
  },
  {
    h: "Meta Ads connection",
    body: [
      "When a brand connects Meta Ads through Facebook Login for Business, Gravity Pants receives and stores the Meta user ID and name; the list of shared ad accounts (ID, name, currency and status); shared Facebook Pages; linked Instagram business accounts; and the ad pixels the user shared. The access token is stored encrypted using AES-256-GCM and is never exposed in the browser.",
      "We use this connection only for the brand's Meta Ads workflow in Brand Home. Currently it lets the brand choose and save shared assets. Publishing the brand's video ads and showing campaign status and performance are planned uses, not features available in this version. We never sell or share the stored connection data with other brands or unrelated third parties; requests to Meta use the connection only for the brand's authorized workflow.",
      "To remove the stored connection, disconnect Meta in the app, or remove Gravity Pants in Facebook Settings → Business Integrations. Removal triggers automatic deletion of the stored connection. You can also email info@gravitypants.com. If you send a data deletion request through Meta, its confirmation code lets you check the status on our Meta data deletion status page. The private receipt keeps the Meta user ID, confirmation code, status and request/completion dates; the public check shows only the status and dates, never the Meta user ID.",
    ],
  },
  {
    h: "Your choices",
    body: [
      "You can download your exports at any time from the Export page.",
      "You can delete ads, photos and brand kits from the app whenever you like.",
      "To delete your account and all associated data, write to info@gravitypants.com and we'll take care of it.",
      "To delete information shared through Meta, remove Gravity Pants from your Facebook Business Integrations and choose Send Request. Meta will give you a confirmation code for checking the request status with us.",
    ],
  },
  {
    h: "Advertising measurement and cookies",
    body: [
      "On Gravity Pants and Aimanté public pages, Meta Pixel measures page visits for Facebook and Instagram advertising. Meta receives the page address (without query parameters or fragments), advertising cookie identifiers and technical connection data such as IP address and browser information. On Aimanté, the Google Ads tag also measures page visits so Google can tell which ad clicks lead to a visit and optimize those ads. Google receives the page address including the ad click identifier, advertising cookie identifiers and technical connection data; ad personalization is turned off for these visits. We do not send account details, uploaded content, registrations or purchase events through either installation. Private account pages, Shopify and embedded reel players load neither.",
      "In regions requiring advertising consent, tracking remains off until you accept. Elsewhere it may run without a banner, subject to your saved refusal and browser opt-outs. Unresolved locations default to requiring consent. Ad clicks and impressions are reported by the advertising platforms regardless of your website choice.",
      "Cookie settings lets you accept, reject or withdraw advertising consent at any time. We keep a visitor reference, timestamps, region and the notice and choices shown in this browser, preserving earlier acceptance when you later withdraw. Changes apply to other open tabs on the same site. Clearing browser storage removes that local record. Withdrawal stops new advertising events; it does not undo data already received by Meta or Google.",
    ],
  },
  {
    h: "Visitor analytics and hosting",
    body: [
      "Lovable's analytics uses no cookies, stores nothing on your device, does not keep IP addresses and does not identify visitors. It records pages visited, where visitors came from, country, browser, operating system and device type, time on page, page load speed, errors and clicks. Detailed data is kept for 90 days and daily summaries for a year.",
      "We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor, whatever you choose on our cookie banner: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you. Our advertising banner controls Meta and Google advertising, but does not pass your choice to Lovable's analytics.",
      "Our own visit statistics are separate: on public pages, Gravity Pants stores a visitor reference in local storage and a session reference in session storage, and sends them with the page, referring site, campaign parameters and device type to our private analytics records. First-visit attribution is saved in your browser for 30 days and may be linked to your account when you sign up. Google Analytics and Google Tag Manager also run on eligible public pages; Google receives page visits and technical/browser information and may use cookies or browser storage according to the Google consent settings. They do not load on private account, Shopify or embedded player pages.",
      "Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.",
    ],
  },
  {
    h: "Contact",
    body: ["Questions about this policy? Email info@gravitypants.com."],
  },
];

function PrivacyPage() {
  return (
    <SiteShell>
      <article className="mx-auto max-w-[760px] px-5 pb-24 pt-16 md:pt-24">
        <p className="text-[15px] font-semibold text-site-eyebrow">Legal</p>
        <h1 className="mt-3 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-site-ink md:text-[56px]">Privacy policy</h1>
        <p className="mt-4 text-[15px] text-site-muted">Last updated: December 2026</p>
        <p className="mt-6 text-[17px] leading-[1.5] text-site-secondary">Gravity Pants turns your photos into video ads. This policy explains what we collect, why, and the choices you have. The short version: your content is yours, we don't sell data, and we keep things private by default.</p>
        {sections.map((s) => (
          <section key={s.h} className="mt-10">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-site-ink">{s.h}</h2>
            <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.55] text-site-secondary">
              {s.body.map((p) => <li key={p}>{p}</li>)}
            </ul>
            {s.h === "Meta Ads connection" && <Link to="/meta-deletion-status" className="mt-4 inline-block text-[15px] text-link hover:underline">Check a Meta data deletion request</Link>}
            {s.h === "Visitor analytics and hosting" && <p className="mt-4 text-[15px] leading-[1.55] text-site-secondary">Lovable collects this data for us. <a href="https://lovable.dev/privacy" className="text-link hover:underline">Lovable's privacy policy</a> explains how it handles it.</p>}
          </section>
        ))}
      </article>
    </SiteShell>
  );
}
