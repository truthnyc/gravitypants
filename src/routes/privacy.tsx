import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/privacy")({
  head: () => siteHead({ path: "/privacy", title: "Privacy policy — Gravity Pants", description: "How Gravity Pants collects, uses and protects your data." }),
  component: PrivacyPage,
});

const sections: { h: string; id?: string; body: string[] }[] = [
  {
    h: "What we collect",
    body: [
      "Account details: your name and email address when you sign up.",
      "Your content: the photos you upload and the ads, brand kits and templates you create. These belong to you.",
      "Billing details: payments are handled by our payment provider; we never see or store your full card number.",
      "Usage basics: which features you use and technical logs that keep the service running and secure.",
      "Location-based greeting: the Aimanté directory home page opens with a short greeting that matches your local time of day and weather. To show it, we use the approximate location (country and city) that our hosting provider works out from your internet connection; when that isn't available, GeoJS estimates it from your IP address. Open-Meteo then supplies the current weather for that approximate area. We never ask for your device's precise location, and we don't save your location to your account or anywhere else. GeoJS receives your IP address and Open-Meteo receives only the approximate area.",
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
    h: "How we protect your data",
    id: "data-protection",
    body: [
      "We have security procedures in place to protect the confidentiality of your data, including sensitive data such as Google user data we receive when you connect Google Ads.",
      "Encryption in transit: data moving between your browser, Gravity Pants and Google is encrypted using HTTPS (TLS).",
      "Encryption of access credentials: the Google refresh token that lets Gravity Pants reach your Google Ads account is encrypted with AES-256-GCM before it is stored. The encryption key is kept separately from the database, and the token is never sent to the browser.",
      "Access controls: database rules limit each workspace's data to the members of that workspace. Your stored Google Ads connection can only be read by our servers, and only the workspace owner can connect Google Ads, choose the account or disconnect it.",
      "Limited staff access: our staff can't see your Google data unless you ask us for support and agree to it, or unless it's needed for security or to comply with the law.",
      "Minimum access: we ask Google only for the permissions the Google Ads connection needs, and we keep a log of the changes Gravity Pants makes in your Google Ads account.",
      "Secure deletion: when you disconnect Google Ads in Gravity Pants, we delete the stored token straight away, and the rest of your Google Ads data within 30 days.",
    ],
  },
  {
    h: "Meta Ads connection",
    id: "data-deletion",
    body: [
      "When you connect Meta Ads through Facebook Login for Business, you choose exactly which ad account, Facebook Page, Instagram account and pixel Gravity Pants can use. We don't access anything else.",
      "We store: your Meta user ID and name; the ad accounts you shared (ID, name, currency, status and time zone); the Facebook Pages you shared; the Instagram professional accounts linked to them; the pixels you shared; your saved choices and maximum daily budget; and the access token, stored encrypted with AES-256-GCM and never sent to the browser.",
      "When you use the connection, we also store the campaigns, ad sets, ads, creatives and videos in that ad account (IDs, names, status, budgets and dates, and Meta's review feedback); daily results for each ad (spend, impressions, reach, clicks, landing page views, purchases, purchase value and currency); and a log of each change Gravity Pants made in Meta on your behalf.",
      "We use that access only to create and manage the ads you ask for and to show you their results in Gravity Pants. Your connection is encrypted, and we never sell or share your data.",
      "You can remove access at any time, from Channels in Gravity Pants or from Business integrations in Meta Business Suite, and ask us to delete your Meta data. Removing Gravity Pants in Meta sends us a deletion request and deletes the stored connection automatically; you can also email info@gravitypants.com. Meta gives you a confirmation code you can use on our Meta data deletion status page. The private record of the request keeps the Meta user ID, confirmation code, status and dates; the public status page shows only the status and dates.",
    ],
  },
  {
    h: "Google Ads connection",
    id: "google-ads",
    body: [
      "Available on the Team plan. When you connect Google Ads, you sign in with Google and choose the Google Ads account and YouTube channel Gravity Pants can use. We ask Google only for access to manage your Google Ads accounts, plus your email address to show which Google account is connected.",
      "What we store: your Google account email; the list of Google Ads accounts your Google sign-in can reach (account ID, name, currency and time zone, plus the manager account ID and name, if there is one) and which of them you choose; the YouTube channel ID; the campaigns, ads and video assets we create for you; their daily performance (impressions, views, clicks, conversions and cost); a log of every change we make in Google Ads; and the refresh token, stored encrypted with AES-256-GCM and never sent to the browser.",
      "How we use it: only to upload the reels you choose, to create and manage the paused ads you ask for, and to show you their results in Gravity Pants. Reels you send to Google Ads are uploaded to your YouTube channel through Google Ads, because Google requires video ads to come from YouTube. We never turn ads on or change budgets unless you do it yourself.",
      "What we never do: we don't sell Google user data, use it for advertising, use it to train AI models, or share it with anyone except the service providers who host and run Gravity Pants under contract. Our staff can't see your Google data unless you ask us for support and agree to it, or unless it's needed for security or to comply with the law.",
      "Removing access: disconnect from Channels in Gravity Pants, or remove Gravity Pants at myaccount.google.com/permissions. Either way we delete the stored token straight away and the rest of your Google Ads data within 30 days. Videos already on your YouTube channel and ads already in your Google Ads account stay there; you can delete them in YouTube Studio and Google Ads.",
    ],
  },
  {
    h: "Government requests",
    body: [
      "If a government or law enforcement authority asks us for your data, we review each request to make sure it is legally valid and properly scoped.",
      "We challenge requests that are unlawful, overly broad or not made through the proper legal process.",
      "When we must comply, we disclose only the minimum data the request legally requires. Where the law allows, we tell the affected account owner before disclosing anything.",
    ],
  },
  {
    h: "Your choices",
    body: [
      "You can download your exports at any time from the Export page.",
      "You can delete ads, photos and brand kits from the app whenever you like.",
      "To delete your account and all associated data, write to info@gravitypants.com and we'll take care of it.",
      "To delete information shared through Meta, remove Gravity Pants from your Facebook Business Integrations and choose Send Request. Meta will give you a confirmation code for checking the request status with us.",
      "Google Ads: disconnect from Channels or remove Gravity Pants at myaccount.google.com/permissions; we delete your Google Ads data within 30 days.",
    ],
  },
  {
    h: "Advertising measurement and cookies",
    body: [
      "On Gravity Pants and Aimanté public pages, Meta Pixel measures page visits for Facebook and Instagram advertising. Meta receives the page address (without query parameters or fragments), advertising cookie identifiers and technical connection data such as IP address and browser information. On Aimanté, the Google Ads tag also measures page visits so Google can tell which ad clicks lead to a visit and optimize those ads. Google receives the page address including the ad click identifier, advertising cookie identifiers and technical connection data; ad personalization is turned off for these visits. This is separate from the Google Ads connection above. Data from your connected Google Ads account is never used for our own advertising or measurement. We do not send account details, uploaded content, registrations or purchase events through either installation. Private account pages, Shopify and embedded reel players load neither.",
      "In regions requiring advertising consent, tracking remains off until you accept. Elsewhere it may run without a banner, subject to your saved refusal and browser opt-outs. Unresolved locations default to requiring consent. Ad clicks and impressions are reported by the advertising platforms regardless of your website choice.",
      "Cookie settings lets you accept, reject or withdraw advertising consent at any time. We keep a visitor reference, timestamps, region and the notice and choices shown in this browser, preserving earlier acceptance when you later withdraw. Changes apply to other open tabs on the same site. Clearing browser storage removes that local record. Withdrawal stops new advertising events; it does not undo data already received by Meta or Google.",
    ],
  },
  {
    h: "Visitor analytics and hosting",
    body: [
      "Lovable, the platform that hosts and runs Gravity Pants, provides our visitor analytics. Its analytics uses no cookies, stores nothing on your device, does not keep IP addresses and does not identify visitors. It records pages visited, where visitors came from, country, browser, operating system and device type, time on page, page load speed, errors and clicks. Detailed data is kept for 90 days and daily summaries for a year.",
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
          <section key={s.h} id={s.id} className="mt-10 scroll-mt-24">
            <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-site-ink">{s.h}</h2>
            <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.55] text-site-secondary">
              {s.body.map((p) => <li key={p}>{p}</li>)}
            </ul>
            {s.h === "Meta Ads connection" && <Link to="/meta-deletion-status" className="mt-4 inline-block text-[15px] text-link hover:underline">Check a Meta data deletion request</Link>}
            {s.id === "google-ads" && <p className="mt-4 text-[15px] leading-[1.55] text-site-secondary">Gravity Pants' use and transfer of information received from Google APIs to any other app will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" className="text-link hover:underline">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>}
            {s.h === "Visitor analytics and hosting" && <p className="mt-4 text-[15px] leading-[1.55] text-site-secondary">Lovable collects this data for us. <a href="https://lovable.dev/privacy" className="text-link hover:underline">Lovable's privacy policy</a> explains how it handles it.</p>}
          </section>
        ))}
      </article>
    </SiteShell>
  );
}
