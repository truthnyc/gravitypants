import { SHOPIFY_LISTING_URL } from "@/lib/shopify/listing";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PLAN_LIMITS, SEAT_ADDON } from "@/lib/stillframe/plans-config";
import { ArrowRight, Check } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/features")({
  head: () => siteHead({ path: "/features", title: "Product Video Maker Features — Gravity Pants", description: "Make MP4, GIF and HTML5 ads in Vertical 9:16, Portrait 4:5, Square 1:1, Landscape 16:9 and Wide 5:4, plus custom sizes. Portrait is recommended for Instagram, Facebook and LinkedIn feeds." }),
  component: FeaturesPage,
});

const groups = [
  {
    id: "channels",
    eyebrow: "Channels & publishing · Team",
    title: "One reel. Your store, email and ads.",
    points: [
      "Available exclusively on the Team plan",
      "Connect your Shopify store, Klaviyo email, Meta Ads and Google Ads accounts in Channels",
      "Send exported videos and GIFs to the Shopify products you choose",
      "Send GIFs to your Klaviyo image library; no email or flow starts automatically",
      "Create paused Facebook and Instagram ads, then review before going live",
      "Set a maximum daily budget; Meta bills your ad spend directly with no Gravity Pants markup",
      "See organic activity and Meta ad performance together in Results",
      "Google Ads — Upload reels to your YouTube channel and create paused Demand Gen ads for YouTube, Shorts, Discover and Gmail. Turn them on when you're ready, and see views, clicks and cost in Results.",
    ],
  },
  {
    id: "product-link",
    eyebrow: "AI product-link drafts",
    title: "One product link. Three ways to tell its story.",
    points: [
      "Read the product name, available price and photos from a product page",
      "Check the facts against the page and take your brand’s voice into account",
      "Review what we understood before any stories are written",
      "Keep or remove facts and photos, edit what makes it different and add a must-say line",
      "Choose from three story drafts, each with a different template and your selected brand kit",
      "Story shapes include Why it exists, How it’s made, A moment with it, Look closer and Just the product, where the page supports them",
      "Templates matched to the story’s slide count, with checks for unsupported claims and clichés",
      "Open your chosen draft in the editor; nothing is posted automatically",
      `${PLAN_LIMITS.free.linkDrafts} draft on Free, up to ${PLAN_LIMITS.starter.linkDrafts} a month on Starter, unlimited on Team`,
    ],
  },
  {
    id: "photos",
    eyebrow: "Photos & frames",
    title: "Your photos, already in order.",
    points: [
      "New reel starts with your photos, your default brand kit and a preset main size",
      "Drag and drop photos, or pick them from your computer",
      "New frames start with empty text, never sample words",
      "Each photo becomes a frame, timed automatically",
      "Add, duplicate, reorder or delete a frame in one click",
      "Move and zoom a photo inside the frame",
      "Paste a photo straight from your clipboard",
    ],
  },
  {
    id: "editing",
    eyebrow: "Editing",
    title: "Tap the thing you want to change.",
    points: [
      "Photo, headline, subline and logo on every frame",
      "Controls appear only for what you selected, with the rest under Fine-tune",
      "Background colour sits inside Photo",
      "Off brand marks frames that differ from your kit, with Reset to brand style",
      "Help button in the top bar; the … menu keeps Exports and reuse options",
      "Undo and redo any change",
      "Everything saves as you work",
      "Play the reel while you edit",
    ],
  },
  {
    id: "text",
    eyebrow: "Text & fonts",
    title: "Words that look designed.",
    points: [
      "AI suggests headlines and sublines from your photo, brand voice and creative brief (paid plans)",
      "Suggestions never make up prices or facts",
      "Search and preview the whole Google Fonts library",
      "Upload your own font file",
      "Size, weight and color for headline and subline",
      "Nine fixed positions, no nudging",
      "Apply one text style to every frame at once",
      "Optional darkening behind text for readability",
    ],
  },
  {
    id: "brand",
    eyebrow: "Brand kits",
    title: "Save your brand once.",
    points: [
      "Logo, colors and fonts on every plan",
      "Creative brief on paid plans: what you sell, who it is for, key messages and claims never to make",
      "Named brand kits: 1 on Starter, unlimited and shareable on Team, each with text style, allowed colors, positions, motion and voice",
      "Switching kits changes logo and fonts at every size; Apply style is a separate choice",
      "Templates keep their own layout; your kit fills in the rest",
      "Logo placement, size and opacity",
      "Brand colors in every color picker",
      "Optional end card on every ad",
      "Shared brand kits on the Team plan",
    ],
  },
  {
    id: "motion",
    eyebrow: "Motion & timing",
    title: "Smooth without any fiddling.",
    points: [
      "Transitions: fade, slide, swipe, zoom and cut",
      "Text animations: rise up, fade in and typewriter",
      "Photo movement: slow zoom and pan",
      "Each frame gets its own length, from 0.5 to 10 seconds",
      "Live playback with a moving playhead",
    ],
  },
  {
    id: "formats",
    eyebrow: "Formats",
    title: "One design, every screen.",
    points: [
      "Vertical 9:16 for Reels, Stories and TikTok",
      "Portrait 4:5 — recommended for Instagram, Facebook and LinkedIn feeds",
      "Square 1:1 for square feed posts",
      "Landscape 16:9 for banners and YouTube",
      "Wide 5:4 for websites, Facebook and LinkedIn feeds",
      "Custom sizes for other placements",
      "Switch format while editing and keep your words in place",
    ],
  },
  {
    id: "export",
    eyebrow: "Export",
    title: "Files ready to post.",
    points: [
      "MP4 for ads and social posts",
      "Animated GIF for email and websites",
      "HTML5 for display ads, as a zip — HTML5 on Team",
      "Every size in one go, each adapted automatically from your main size",
      "Brand check before export: logo, brand style, contrast and text fit, with one-click fixes",
      "Leftover placeholder text is caught before you export or publish to Meta",
      "Exports made in your browser, so nothing queues",
      "Finished files kept for 30 days to download again",
    ],
  },
  {
    id: "templates",
    eyebrow: "Templates & reuse",
    title: "Make one. Make fifty.",
    points: [
      "Ready-made templates from Gravity Pants",
      "Save your own ad as a template",
      "Make another from the same kit with new photos",
      "Duplicate and rename any ad",
      "Search your ads by name or template",
    ],
  },
  {
    id: "account",
    eyebrow: "Account & team",
    title: "Room for the people you work with.",
    points: [
      "Your ads, photos and exports stay private to your workspace",
      `Team plan: ${PLAN_LIMITS.team.seats} seats with shared templates and brand kits; extra seats $${SEAT_ADDON.monthly.price}/month each`,
      "Invite people by email, with owner, admin and editor roles",
      "Plan, exports and invoices on one billing page",
      "Email support on Starter; priority support on Team",
    ],
  },
] as const;

// Details moved from the homepage, retained here alongside the full feature catalogue.
const moreFeatures = [
  { title: "Timing for each photo", body: "Choose how long each photo stays on screen. Drag to make it shorter or longer.", hash: "motion" },
  { title: "Duplicate with new photos", body: "Made an ad that works? Swap in new photos and keep everything else.", hash: "templates" },
  { title: "Every Google Font", body: "Search the whole Google Fonts library right in the editor and preview it on your ad.", hash: "text" },
];

const allFeatures = [
  ["Channels & publishing (Shopify, Klaviyo, Meta Ads, Google Ads) — Team only", "Shopify product-page videos and GIFs", "Klaviyo GIF image library", "Paused Meta ads with a daily budget cap", "Paused Google Demand Gen ads on YouTube, Shorts, Discover and Gmail", "Unified Results with Meta and Google Ads reporting", "No ad-spend commission"],
  ["AI product-link drafts", "Product facts checked against the page", "Review facts and photos before generation", "Your own must-say line", "Three stories on different templates", "Selected brand kit applied", `${PLAN_LIMITS.free.linkDrafts} draft on Free, up to ${PLAN_LIMITS.starter.linkDrafts} a month on Starter, unlimited on Team`],
  ["Photos", "Start from photos", "Default kit and preset size", "Drag-and-drop photos", "Automatic frames and timing", "Move and zoom inside a frame", "Add, duplicate, delete frames"],
  ["Editing", "Photo, headline, subline, logo", "Tap to select", "Fine-tune for extra controls", "Off brand and Reset to brand style", "Undo and redo", "Saves as you work"],
  ["Text", "AI suggestions in your brand voice (paid)", "Google Fonts picker", "Upload your own font", "Size, weight, color", "Nine-point position", "Same on all frames"],
  ["Brand", "Logo, colors, fonts", "Creative brief (paid)", "Named kits with style and voice (Starter and Team)", "Logo placement and size", "End card", "Shared kits on Team"],
  ["Motion", "Fade, slide, swipe, zoom, cut", "Rise up, fade in, typewriter", "Slow zoom and pan", "Per-frame timing"],
  ["Formats", "Vertical 9:16, Portrait 4:5, Square 1:1, Landscape 16:9, Wide 5:4 and custom", "Portrait recommended for Instagram, Facebook and LinkedIn feeds", "Switch while editing", "Layout adapts to the shape"],
  ["Export", "MP4, GIF and HTML5", "HTML5 on Team", "All sizes at once", "Brand check with one-click fixes", "Placeholder text check", "Made in your browser", "Kept for 30 days"],
  ["Templates", "Ready-made templates", "Save your own", "Make another from a kit", "Duplicate and rename"],
  ["Account", "Private workspace", "Team seats and roles", "Email invites", "Billing and invoices"],
  ["Support", "Help center", "Email support on Starter; priority support on Team"],
];

function FeaturesPage() {
  return <SiteShell><div className="features-page">
    <section className="features-hero">
      <span className="site-eyebrow">Features</span>
      <h1>Everything you need.<br /><span>Nothing to learn.</span></h1>
      <p className="site-lede">Gravity Pants does one thing: it turns your photos into video ads. Here is everything that comes with it.</p>
      <nav className="features-jumps" aria-label="Jump to section">{groups.map(group => <a href={`#${group.id}`} key={group.id}>{group.eyebrow}</a>)}</nav>
    </section>
    <section className="features-more" aria-label="More ways to make your reel">{moreFeatures.map(feature => <article className="site-card" key={feature.title}><h2>{feature.title}</h2><p>{feature.body}</p><Link to="/features" hash={feature.hash} className="home-text-link">Explore this feature <ArrowRight size={16} /></Link></article>)}</section>
    <section className="features-list"><div className="features-list-inner">{groups.map(group => <div className="site-card features-group" id={group.id} key={group.id}>
      <span className="site-eyebrow">{group.eyebrow}</span>
      <h2>{group.title}</h2>
      <ul>{group.points.map(point => <li key={point}><span><Check size={13} strokeWidth={2.5} /></span>{point}</li>)}</ul>
      {group.id === "channels" && <p><Link className="text-site-link underline underline-offset-4" to="/google-ads">Explore Google Ads</Link></p>}
      {group.id === "channels" && <Button asChild variant="siteSecondary" size="site"><a href={SHOPIFY_LISTING_URL} target="_blank" rel="noopener" aria-label="Add to Shopify (opens in a new tab)">Add to Shopify</a></Button>}
    </div>)}</div></section>
    <section className="features-all"><div className="features-all-inner"><h2>All features</h2><div className="features-all-grid">{allFeatures.map(([title, ...items]) => <div key={title}><h3>{title}</h3>{items.map(item => <p key={item}>{item}</p>)}</div>)}</div></div></section>
    <section className="features-closing"><div className="site-card features-closing-inner"><div className="features-closing-copy"><h2>See it work on your own photos.</h2><p>Make your first reel, then choose a plan when you're ready.</p><div><Button asChild variant="site" size="site"><Link to="/signup" data-cta="make-first-reel">Make your first reel <ArrowRight size={18} /></Link></Button><Button asChild variant="siteSecondary" size="site"><Link to="/how-it-works">How it works</Link></Button></div></div><div className="features-closing-orbit" aria-hidden="true"><span /></div></div></section>
  </div></SiteShell>;
}
