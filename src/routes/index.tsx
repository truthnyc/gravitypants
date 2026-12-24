// TODO before launch: replace the reference placeholders [LOGO], [Customer logo], [Roaster name], [A customer quote about how fast they made their first reel, and what it did for their sales.], [Photo], [Customer name], [Role, Company], [X], [X] min, [X]%, [Result metric], [One-line result, e.g. how many ads they shipped for a launch], [One-line result, e.g. time saved each week], and [One-line result, e.g. lift in click-through].
import { ReelCarousel } from "@/components/site/ReelCarousel";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type CSSProperties } from "react";
import { ReelVideo } from "@/components/site/ReelVideo";

import { ArrowRight, ArrowUpRight, Check, Play, Sparkles } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { ReelPhone, type ReelFrame } from "@/components/site/ReelPhone";
import { FeaturedAdVideo } from "@/components/site/FeaturedAdVideo";
import { GravityPantsLogo } from "@/components/GravityPantsLogo";
import { Button } from "@/components/ui/button";
import photo1 from "@/assets/site/purl-soho-photo-1.webp.asset.json";
import photo2 from "@/assets/site/purl-soho-photo-2.webp.asset.json";
import photo3 from "@/assets/site/purl-soho-photo-3.webp.asset.json";
import heroPoster from "@/assets/site/example-of-the-week-poster.webp.asset.json";
import featuredVideo from "@/assets/site/example-of-the-week.mp4.asset.json";
import featuredWebm from "@/assets/site/example-of-the-week.webm.asset.json";
import jewelryVideo from "@/assets/site/fine-jewelry-gifts.mp4.asset.json";
import jewelryWebm from "@/assets/site/fine-jewelry-gifts.webm.asset.json";
import jewelryPoster from "@/assets/site/fine-jewelry-gifts-poster.webp.asset.json";
import jewelryFrame1 from "@/assets/site/fine-jewelry-frame-1.webp.asset.json";
import jewelryFrame2 from "@/assets/site/fine-jewelry-frame-2.webp.asset.json";
import jewelryFrame3 from "@/assets/site/fine-jewelry-frame-3.webp.asset.json";
import { SITE_ORIGIN, siteHead } from "@/lib/site/seo";
import { siteWatchSlugs } from "@/lib/site/watch";
import { listSiteReels } from "@/lib/site/reels.functions";
import { FORMAT_LABEL, ratioToFormat, type ReelFormat, type SiteReel } from "@/lib/site/reels";
import { getHomepageContent } from "@/lib/site/homepage.functions";
import { sizedPhotoSrc, sizedPhotoSrcSet } from "@/lib/site/sized-photo";
import { DEFAULT_CAROUSEL, DEFAULT_CONTENT, DEFAULT_EXPORTED, HERO_PHOTOS_MAX, featuredVideo as pickVideo, heroCopy, heroSpacing, photoSrc } from "@/lib/site/homepage";

export const Route = createFileRoute("/")({
  head: ({ loaderData }) => {
    const head = siteHead({
      path: "/",
      title: "Turn Photos into Video Ads, Reels & GIFs – Gravity Pants",
      description:
        "Gravity Pants turns your photos into short video ads, Reels and GIFs for Instagram, TikTok and Facebook. No editing skills needed. Your first reel is free.",
    });
    const jsonLd = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "Organization",
          "@id": `${SITE_ORIGIN}/#org`,
          name: "Gravity Pants",
          url: `${SITE_ORIGIN}/`,
          logo: `${SITE_ORIGIN}/apple-touch-icon.png`,
          email: "help@gravitypants.com",
        },
        {
          "@type": "WebSite",
          "@id": `${SITE_ORIGIN}/#website`,
          name: "Gravity Pants",
          url: `${SITE_ORIGIN}/`,
          publisher: { "@id": `${SITE_ORIGIN}/#org` },
        },
        {
          "@type": "SoftwareApplication",
          "@id": `${SITE_ORIGIN}/#software`,
          name: "Gravity Pants",
          applicationCategory: "MultimediaApplication",
          operatingSystem: "Web browser",
          url: `${SITE_ORIGIN}/`,
          description:
            "Turns still product photos into short MP4 video ads, animated GIFs and HTML5 display ads for social media and the web.",
          publisher: { "@id": `${SITE_ORIGIN}/#org` },
          offers: { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        },
      ],
    };
    // Preload the hero reel's still frame so the largest element paints early.
    return {
      ...head,
      links: [
        ...(head.links ?? []),
        {
          rel: "preload",
          as: "image",
          fetchPriority: "high",
          href: loaderData ? pickVideo(loaderData.content.hero.reelId, loaderData.allReels, 3).poster : heroPoster.url,
        },
      ],
      scripts: [...head.scripts, { type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    };
  },
  loader: async () => {
    const [reels, content] = await Promise.all([
      listSiteReels().catch(() => [] as SiteReel[]),
      getHomepageContent().catch(() => DEFAULT_CONTENT),
    ]);
    // The carousel follows Admin → Website Reels exactly, including featured Directory reels.
    return { reels, allReels: reels, content };
  },
  component: Home,
});

const colors = {
  hero: ["#C9B8A3", "#2F3A33", "#8C2F2B"],
  candle: ["#1F2937", "#8C2F2B", "#EBDDC6"],
  plant: ["#234A33", "#D98E5F", "#F1E4D3"],
  fashion: ["#B8C4D6", "#1D2A3A", "#E4B363"],
};
const exampleColors = [
  colors.fashion,
  ["#3A2E1F", "#B8860B", "#E6D5B8"],
  colors.candle,
  ["#E8C7C0", "#B85C4E", "#FFF6F2"],
  colors.plant,
  ["#E9C38B", "#8A5A2B", "#F6EBDD"],
  ["#D6E4F0", "#1D1D1F", "#E36A3A"],
  ["#2E2A3A", "#E4C27A", "#EFE7F2"],
];
function frames(name: string, palette: string[]): ReelFrame[] {
  return palette.map((background, i) => ({
    background,
    artwork: <img src={`/site-art/${name}-${i + 1}.svg`} alt="" aria-hidden="true" />,
  }));
}
const purlFrames: ReelFrame[] = [photo1, photo2, photo3].map((photo) => ({
  background: "#1D2A3A",
  artwork: <img src={photo.url} alt="" aria-hidden="true" />,
}));
type HomeExample = {
  id?: string;
  name: string;
  headline?: string;
  subline?: string;
  detail: string;
  frames?: ReelFrame[];
  layout?: "top";
  logo?: string;
  video?: string;
  videoWebm?: string | undefined;
  preview?: string | undefined;
  poster?: string | undefined;
  videoFormat?: ReelFormat;
  href?: string | undefined;
  brandSlug?: string | undefined;
};
// Only real brand reels managed in /admin/reels appear in the carousel.
function homeExamples(reels: SiteReel[]): HomeExample[] {
  return reels.map((r) => ({
    id: r.id,
    name: r.title,
    logo: r.brand,
    detail: `${r.photos} photos · ${r.seconds} sec · ${FORMAT_LABEL[r.format]} · ${r.brand}`,
    video: r.video,
    videoWebm: r.videoWebm ?? undefined,
    preview: r.preview ?? undefined,
    poster: r.previewPoster ?? r.poster ?? undefined,
    videoFormat: r.format,
    href: r.href ?? undefined,
    brandSlug: r.brandSlug ?? undefined,
  }));
}
function HomeReelVideo({ example }: { example: HomeExample }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const thumb = ratio ? ratioToFormat(ratio) : example.videoFormat;
  return (
    <div className={`home-example-video${thumb ? ` home-example-video-${thumb}` : ""}`}>
      <ReelVideo
        video={example.video!}
        videoWebm={example.videoWebm}
        preview={example.preview}
        poster={example.poster}
        playOnIntent
        label={`${example.name} video ad`}
        onRatio={setRatio}
      />
    </div>
  );
}

function HomeExampleMedia({
  example,
  index,
  count,
  hidden,
}: {
  example: HomeExample;
  index: number;
  count: number;
  hidden: boolean;
}) {
  const media = example.video ? (
    <HomeReelVideo example={example} />
  ) : example.frames ? (
    <ReelPhone
      frames={example.frames}
      headline={example.headline ?? ""}
      subline={example.subline ?? ""}
      layout={example.layout}
      logo={example.logo}
    />
  ) : (
    <Reel
      id={`ex-${index % count}`}
      palette={exampleColors[index % exampleColors.length] ?? colors.fashion}
      headline={example.headline ?? ""}
      subline={example.subline ?? ""}
    />
  );
  return example.href ? (
    <a
      className="site-reel-link"
      href={example.href}
      target="_blank"
      rel="noopener noreferrer"
      tabIndex={hidden ? -1 : undefined}
      aria-hidden={hidden || undefined}
      aria-label={`${example.logo ?? example.name} website`}
    >
      {media}
    </a>
  ) : (
    media
  );
}
const tabs = ["Edit in a tap", "Brand kit", "Motion", "Timing", "Export"] as const;
type Tab = (typeof tabs)[number];
const tabCopy: Record<Tab, { title: string; body: string }> = {
  "Edit in a tap": {
    title: "Tap it. Change it.",
    body: "Photos, words, logos, timing and transitions each have their own simple controls. You see the everyday settings first, with the rest under Fine-tune.",
  },
  "Brand kit": {
    title: "Keep every ad on brand.",
    body: "Save your logo, colors and fonts once. Your default brand kit is already selected when you start a new reel from photos, and a brand check before export points out anything off brand.",
  },
  Motion: {
    title: "Add just enough movement.",
    body: "Choose how photos, words and frames move. Start with a preset, then adjust it if you want more control.",
  },
  Timing: {
    title: "Choose how long each photo stays.",
    body: "Hold an important photo a little longer or move quickly through the rest. Play the reel at any time to check the pace.",
  },
  Export: {
    title: "Download every size you need.",
    body: "Export Vertical 9:16, Portrait 4:5, Square 1:1, Wide 5:4 and Landscape 16:9 together, plus custom sizes. Choose MP4 for ads and social posts, GIF for email and websites, or HTML5 for display ads (HTML5 on Team). On Team, send reels straight to Shopify, Klaviyo, Meta Ads and Google Ads.",
  },
};
function Primary({
  children,
  to = "/signup",
  cta,
}: {
  children: React.ReactNode;
  to?: "/signup" | "/examples";
  cta?: string;
}) {
  return (
    <Button asChild variant="site" size="site" className="home-button">
      <Link to={to} data-cta={cta}>
        {children}
      </Link>
    </Button>
  );
}
function Secondary({
  children,
  to,
  cta,
}: {
  children: React.ReactNode;
  to: "/pricing" | "/signup" | "/examples";
  cta?: string;
}) {
  return (
    <Button asChild variant="siteSecondary" size="site" className="home-button">
      <Link to={to} data-cta={cta}>
        {children}
      </Link>
    </Button>
  );
}
function Heading({ eyebrow, children, wide }: { eyebrow: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="home-heading" style={wide ? { maxWidth: "none" } : undefined}>
      <span className="site-eyebrow">{eyebrow}</span>
      <h2 className="site-h2">{children}</h2>
    </div>
  );
}
function Reel({
  id,
  palette,
  headline,
  subline,
  size = "medium",
  logoBadge,
}: {
  id: string;
  palette: string[];
  headline: string;
  subline: string;
  size?: "small" | "medium" | "large";
  logoBadge?: React.ReactNode;
}) {
  return (
    <ReelPhone size={size} frames={frames(id, palette)} headline={headline} subline={subline} logoBadge={logoBadge} />
  );
}
function FormatShapes({ labelled = false }: { labelled?: boolean }) {
  return (
    <div className="home-formats home-formats-five">
      {["9:16", "4:5", "1:1", "5:4", "16:9"].map((x, i) => (
        <div key={x} className="home-format">
          <div className={`home-format-shape home-format-${i}`}>
            <b>
              New season.
              <br />
              New color.
            </b>
          </div>
          {labelled && <span>{x}</span>}
        </div>
      ))}
    </div>
  );
}
function BeforeAfter({
  stills,
  title,
  detail,
  video,
  videoWebm,
  poster,
  format = "916",
  imageLabel = "Original photos",
  alts,
}: {
  stills: string[];
  title: string;
  detail: string;
  video: string;
  videoWebm?: string | undefined;
  poster?: string | undefined;
  format?: ReelFormat;
  imageLabel?: string;
  /** Descriptive alt text per still, naming the product and brand. */
  alts: string[];
}) {
  return (
    <article className="site-card home-before-card">
      <div className={`home-before-art${format === "169" ? " home-before-landscape" : ""}`}>
        <div className="home-stills examples-featured-stills">
          <small>{imageLabel}</small>
          {stills.map((src, i) => (
            <img
              key={src}
              src={src}
              alt={alts[i] ?? `${title}, ${imageLabel === "Video frames" ? "video frame" : "original product photo"}`}
              loading="lazy"
              width={format === "169" ? 480 : 514}
              height={format === "169" ? 270 : 720}
            />
          ))}
        </div>
        <ArrowRight className="home-arrow" strokeWidth={1.7} />
        <div className="home-before-video examples-featured-phone">
          <small>Video ad</small>
          <FeaturedAdVideo
            controls
            video={video}
            videoWebm={videoWebm}
            poster={poster}
            label={`${title} video ad`}
            format={format}
          />
        </div>
      </div>
      <div className="home-before-caption">
        <div>
          <h3>{title}</h3>
          <p>{detail}</p>
        </div>
        <Button asChild variant="siteSecondary" size="siteHeader" className="home-use">
          <Link to="/signup" data-cta="begin-with-style">
            Begin with this style
          </Link>
        </Button>
      </div>
    </article>
  );
}
function SpotlightArt({ active }: { active: Tab }) {
  if (active === "Brand kit")
    return (
      <div className="home-kit-preview">
        <div className="home-kit-swatches">
          <span className="home-kit-logo">LOGO</span>
          <span />
          <span />
          <span />
        </div>
        <div className="home-kit-fonts">
          <div>
            <b>Aa</b>
            <small>Headline · Bold</small>
          </div>
          <div>
            <b className="home-serif">Aa</b>
            <small>Subline · Regular</small>
          </div>
        </div>
      </div>
    );
  if (active === "Motion")
    return (
      <div className="home-motion-art">
        <Reel id="ex-0" palette={colors.fashion} headline={"New season.\nNew color."} subline="" size="small" />
        <div className="home-chip-stack">
          {["1 → 2 · Fade", "2 → 3 · Slide", "Headline · Rise up"].map((x) => (
            <span className="home-chip" key={x}>
              {x}
            </span>
          ))}
        </div>
      </div>
    );
  if (active === "Timing")
    return (
      <div className="home-timing-art">
        <div className="home-playline">
          <Play size={16} fill="currentColor" /> <b>0:02.4</b> / 0:08
        </div>
        <div className="home-timing-track">
          <span>1 · 3.5s</span>
          <span>2 · 1.5s</span>
          <span>3 · 3s</span>
          <i />
        </div>
      </div>
    );
  if (active === "Export") return <FormatShapes labelled />;
  return (
    <div className="home-edit-art" aria-hidden="true">
      <div className="home-edit-reel">
        <span className="home-edit-logo" />
        <strong>
          New season.
          <br />
          New color.
        </strong>
        <small>The fall collection</small>
        <span className="home-edit-label">Headline</span>
      </div>
      <div className="home-edit-panel">
        <b>Headline</b>
        <span>New season. New color.</span>
        <small>
          Style <b>Brand style</b>
        </small>
        <small>
          Position <b>Center</b>
        </small>
        <small>
          Fine-tune <b>Font, size, animation</b>
        </small>
      </div>
    </div>
  );
}
function Spotlight() {
  const [active, setActive] = useState<Tab>(tabs[0]);
  return (
    <section id="spotlight" className="home-section home-spotlight">
      <div className="home-spotlight-top">
        <Heading eyebrow="In the editor">
          Tap anything.
          <br />
          Change everything.
        </Heading>
        <div className="home-tabs" role="tablist" aria-label="Editor features">
          {tabs.map((tab) => (
            <Button
              key={tab}
              role="tab"
              aria-selected={tab === active}
              onClick={() => setActive(tab)}
              variant="siteTab"
              size="siteTab"
              className={tab === active ? "home-tab-active" : ""}
            >
              {tab}
            </Button>
          ))}
        </div>
      </div>
      <div className="site-card home-spotlight-card">
        <div className="home-spotlight-copy" role="tabpanel">
          <h3>{tabCopy[active].title}</h3>
          <p>{tabCopy[active].body}</p>
          {active === "Export" ? (
            <Primary>Make your first reel</Primary>
          ) : active === "Motion" ? (
            <div className="home-chips">
              {["Fade", "Slide", "Zoom", "Rise up"].map((x) => (
                <span className="home-chip" key={x}>
                  {x}
                </span>
              ))}
            </div>
          ) : (
            <Link className="home-text-link" to="/features">
              {active === "Edit in a tap"
                ? "All editing features"
                : active === "Brand kit"
                  ? "About brand kits"
                  : "About timing"}{" "}
              <ArrowRight size={16} />
            </Link>
          )}
        </div>
        <div className="home-spotlight-media">
          <SpotlightArt active={active} />
        </div>
      </div>
    </section>
  );
}
const features = [
  { title: "Brand kit", body: "Save your logo, colors and fonts once. Every new ad starts on brand.", art: "kit" },
  {
    title: "Simple motion controls",
    body: "Start with a transition or movement preset, then adjust the amount if you want to.",
    art: "motion",
  },
  {
    title: "Timing for each photo",
    body: "Choose how long each photo stays on screen. Drag to make it shorter or longer.",
    art: "timing",
  },
  {
    title: "Duplicate with new photos",
    body: "Made an ad that works? Swap in new photos and keep everything else.",
    art: "duplicate",
  },
  {
    title: "Export all your formats",
    body: "Download Vertical 9:16, Portrait 4:5, Square 1:1, Wide 5:4 and Landscape 16:9 together as MP4, GIF or HTML5.",
    art: "export",
  },
  {
    title: "Publish to store, email and ads · Team",
    body: "Send MP4s to Shopify product pages, GIFs to Klaviyo, paused Facebook and Instagram ads with a daily budget, and paused Google ads for YouTube. Track plays, spend and ROAS in Results.",
    art: "channels",
  },
  {
    title: "Every Google Font",
    body: "Search the whole Google Fonts library right in the editor and preview it on your ad.",
    art: "fonts",
  },
  {
    title: "Keep every frame consistent",
    body: "Style a headline once and use the same look on every frame. You can still change individual frames.",
    art: "consistent",
  },
];
/** Cards that take two columns on desktop, so the nine cards fill four even rows. */
const FEATURE_PAIRS = new Set(["channels", "consistent"]);
function FeatureArt({ art }: { art: string }) {
  if (art === "ai")
    return (
      <div className="home-feature-art home-ai-art">
        <b>
          <Sparkles size={14} strokeWidth={1.7} /> Suggest headline
        </b>
        <span>Winter starts with a stitch</span>
        <span className="home-ai-pick">
          Softness for short days <Check size={15} strokeWidth={1.7} />
        </span>
        <span>Come in from the cold</span>
      </div>
    );
  if (art === "kit")
    return (
      <div className="home-feature-art home-feature-kit">
        <b>LOGO</b>
        <i />
        <i />
        <i />
        <strong>Aa</strong>
      </div>
    );
  if (art === "motion")
    return (
      <div className="home-feature-art home-chips">
        {["Fade", "Slide", "Zoom", "Rise up"].map((x) => (
          <span className="home-chip" key={x}>
            {x}
          </span>
        ))}
      </div>
    );
  if (art === "timing")
    return (
      <div className="home-feature-art home-timing-track">
        <span>2.5s</span>
        <span>1.5s</span>
        <span>3.5s</span>
      </div>
    );
  if (art === "duplicate")
    return (
      <div className="home-feature-art home-duplicate">
        <span />
        <ArrowRight size={26} strokeWidth={1.7} />
        <span />
        <span />
      </div>
    );
  if (art === "export")
    return (
      <div className="home-feature-art home-export-art">
        <span>
          <b>MP4</b>
          <small>for ads &amp; social</small>
        </span>
        <span>
          <b>GIF</b>
          <small>for email &amp; web</small>
        </span>
        <span>
          <b>HTML5</b>
          <small>for display ads · Team</small>
        </span>
      </div>
    );
  if (art === "channels")
    return (
      <div className="home-feature-art home-export-art home-channel-art">
        <span>
          <b>Shopify</b>
          <small>product pages</small>
        </span>
        <span>
          <b>Klaviyo</b>
          <small>email GIFs</small>
        </span>
        <span>
          <b>Meta Ads</b>
          <small>Views · Spend · ROAS</small>
        </span>
        <span>
          <b>Google Ads</b>
          <small>YouTube · Shorts · Discover · Gmail</small>
        </span>
      </div>
    );
  if (art === "fonts")
    return (
      <div className="home-feature-art home-font-art">
        <span>Slow mornings.</span>
        <strong>Fast shipping.</strong>
        <small>new_arrivals</small>
      </div>
    );
  return (
    <div className="home-feature-art home-consistent">
      <span>
        Same on all frames <i />
      </span>
    </div>
  );
}
function Home() {
  const { reels, allReels, content } = Route.useLoaderData();
  const carousel = content.carousel ?? DEFAULT_CAROUSEL;
  const exportedCard = content.exported ?? DEFAULT_EXPORTED;
  const exportedChips = exportedCard.chips.map((c) => c.trim()).filter(Boolean);
  const allExamples = homeExamples(reels);
  const examples = carousel.maxReels > 0 ? allExamples.slice(0, carousel.maxReels) : allExamples;
  const slugs = siteWatchSlugs(allReels);
  const hero = content.hero;
  const topSpace = heroSpacing(hero.spaceTop);
  const bottomSpace = heroSpacing(hero.spaceBottom);
  const copy = heroCopy(hero);
  const heroVideo = pickVideo(hero.reelId, allReels, 3);
  return (
    <SiteShell>
      <div className="home-page">
        <section
          id="top"
          className="home-hero home-section"
          style={{
            "--hero-space-top": `${topSpace.desktop}px`,
            "--hero-space-bottom": `${bottomSpace.desktop}px`,
            "--hero-space-top-mobile": `${topSpace.mobile}px`,
            "--hero-space-bottom-mobile": `${bottomSpace.mobile}px`,
          } as CSSProperties}
        >
          <div className="home-hero-copy">
            {copy.showAnnouncement && (
              <Link className="home-announcement" to="/google-ads">
                {copy.announcement} {copy.announcementLink && <span>{copy.announcementLink}</span>}
              </Link>
            )}
            <h1>
              {copy.line1}
              {copy.line2 && (
                <>
                  <br />
                  <span>{copy.line2}</span>
                </>
              )}
              {copy.hasHeadline && <br />}
              <span className="home-h1-sub">The product video maker for online stores.</span>
            </h1>
            {copy.lede && <p className="site-lede home-hero-lede">{copy.lede}</p>}
            {copy.showActions && (
              <div className="home-actions">
                {copy.primary && (
                  <Primary cta="make-first-reel">
                    {copy.primary} <ArrowRight size={18} strokeWidth={1.7} />
                  </Primary>
                )}
                {copy.secondary && (
                  <Secondary to="/examples" cta="see-examples">
                    <Play size={17} fill="currentColor" /> {copy.secondary}
                  </Secondary>
                )}
              </div>
            )}
            {copy.note && <p className="home-note">{copy.note}</p>}
          </div>
          <div className={`home-hero-visual${hero.photos.length > 3 ? " has-extra-photos" : ""}`} aria-hidden="true">
            {hero.photos.slice(0, HERO_PHOTOS_MAX).map((p, i) => (
              <div key={i} className={`home-drop home-drop-${["one", "two", "three", "four", "five", "six"][i]}`}>
                <img
                  src={sizedPhotoSrc(photoSrc(p), 320)}
                  srcSet={sizedPhotoSrcSet(photoSrc(p))}
                  sizes="72px"
                  alt={p.alt}
                  width={300}
                  height={400}
                  {...(i === 0
                    ? { loading: "eager" as const }
                    : { loading: "lazy" as const })}
                />
              </div>
            ))}
            <div className="home-hero-phone">
              <FeaturedAdVideo
                tapToggle
                video={heroVideo.video}
                videoWebm={heroVideo.videoWebm}
                preview={heroVideo.preview}
                poster={heroVideo.poster}
                label={heroVideo.label}
                format={heroVideo.format}
              />
              {heroVideo.caption && <p className="featured-reel-caption nums">{heroVideo.caption}</p>}
            </div>
            {exportedCard.visible && (exportedCard.label.trim() || exportedChips.length > 0 || exportedCard.note.trim()) && (
              <div className="site-card home-exported">
                {exportedCard.label.trim() && <span>{exportedCard.label}</span>}
                {exportedChips.length > 0 && <div>{exportedChips.map((c, i) => <span key={i}>{c}</span>)}</div>}
                {exportedCard.note.trim() && <b><Check size={14} strokeWidth={2} /> {exportedCard.note}</b>}
              </div>
            )}
          </div>
        </section>
        {/* Hidden until brand approvals: <section id="customers" className="home-logos home-section"><p>Brands making reels with Gravity Pants</p><div>{Array.from({ length: 6 }, (_, i) => <span key={i}>[Customer logo]</span>)}</div></section> */}
        <section id="examples" className="home-examples">
          {carousel.visible && <div className="home-examples-top home-section">
            <Heading wide eyebrow={carousel.eyebrow}>
              {carousel.heading}
            </Heading>
          </div>}
          {carousel.visible && examples.length > 0 && (<ReelCarousel
            label="Example reels made with Gravity Pants"
            pauseControl
            pointerCopies
            loop={carousel.loop}
            speedSeconds={carousel.speedSeconds}
            items={examples.map((ex, i) => ({
              key: ex.name,
              media: (hidden) => <HomeExampleMedia example={ex} index={i} count={examples.length} hidden={hidden} />,
              title: ex.name,
              detail: ex.detail,
              watch: ex.id ? slugs.get(ex.id) : undefined,
            }))}
          />)}
          <p className="site-gallery-cta home-section">
            Prefer we make it for you?{" "}
            <Link to="/contact" search={{ topic: "brand-reel" }} data-cta="commission-reel">
              Commission a reel <ArrowRight size={16} strokeWidth={1.7} />
            </Link>
          </p>
          <div className="home-gallery-mobile home-section">
            <span className="home-swipe-dots" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <Link className="home-text-link" to="/examples">
              Browse the gallery <ArrowRight size={16} />
            </Link>
          </div>
        </section>
        <section id="how" className="home-section home-how">
          <Heading eyebrow="How it works">From photos to a finished reel.</Heading>
          <div className="home-how-grid">
            <article className="site-card home-step">
              <div className="home-step-art home-photos">
                <div>
                  <span />
                  <span />
                  <span />
                </div>
              </div>
              <div className="home-step-copy">
                <span>01</span>
                <h3>Add your photos</h3>
                <p>Choose the photos you want to use. Each one becomes a frame in your reel.</p>
              </div>
            </article>
            <article className="site-card home-step">
              <div className="home-step-art" aria-hidden="true">
                <div className="home-step-edit">
                  <b>New season.</b>
                  <small>The fall collection</small>
                  <i>Headline</i>
                </div>
              </div>
              <div className="home-step-copy">
                <span>02</span>
                <h3>Add your words and brand</h3>
                <p>Tap a headline, logo, photo or transition to change it. Your work saves as you go.</p>
              </div>
            </article>
            <article className="site-card home-step">
              <div className="home-step-art" aria-hidden="true">
                <FormatShapes />
              </div>
              <div className="home-step-copy">
                <span>03</span>
                <h3>Download your files</h3>
                <p>
                  Get 9:16, 4:5, 1:1, 5:4, 16:9 and custom-size versions as MP4, GIF or HTML5, ready for social, ads,
                  email and websites.
                </p>
              </div>
            </article>
            <article className="site-card home-step">
              <div className="home-step-art" aria-hidden="true">
                <div className="home-step-channels">
                  <span><b>Shopify</b><small>Product pages</small></span>
                  <span><b>Klaviyo</b><small>GIF library</small></span>
                  <span><b>Meta Ads</b><small>Paused ads</small></span>
                  <span><b>Google Ads</b><small>Paused ads</small></span>
                </div>
              </div>
              <div className="home-step-copy">
                <span>04 · Team plan</span>
                <h3>Publish to your channels</h3>
                <p>
                  Connect Shopify, Klaviyo, Meta Ads and Google Ads. Send videos to product pages, GIFs to your email library, and
                  create paused ads with a daily budget cap.
                </p>
                <Link className="home-text-link" to="/google-ads">Explore Google Ads</Link>
              </div>
            </article>
          </div>
          <p className="home-how-more">
            <Link
              className="home-text-link"
              to="/blog/$slug"
              params={{ slug: "how-to-turn-photos-into-a-video" }}
              data-cta="home-photo-video-guide"
            >
              How to turn photos into a video: a step-by-step guide <ArrowRight size={16} />
            </Link>
          </p>
          <p className="home-how-more">
            <a className="home-text-link" href="https://aimante.co" data-cta="home-aimante">
              Browse brand reels by mood on Aimanté <ArrowRight size={16} />
            </a>
          </p>
        </section>
        <section id="product-link" className="home-section home-link-band">
          <article className="site-card home-feature home-feature-full">
            <div>
              <h3>A product link becomes three reel drafts</h3>
              <p>
                Paste a product link. Review the facts and photos, add the one line you must say,
                then choose from three different stories with your selected brand kit and templates matched to their
                slide counts. Open your favorite in the editor before exporting.
              </p>
              <p>
                Already editing? Suggest still offers three headline or subline options from your photo and brand.
              </p>
              <Link to="/how-it-works" className="text-site-link underline underline-offset-4">
                See how product-link drafts work
              </Link>
            </div>
            <FeatureArt art="ai" />
          </article>
        </section>
        <section id="before-after" className="home-section home-before">
          <div className="home-before-top">
            <Heading eyebrow="Before and after">See what images can become.</Heading>
            <p className="site-lede">
              Gravity Pants adds movement, words and your brand, then turns the result into a finished reel.
            </p>
          </div>
          <div className="home-before-grid">
            <BeforeAfter
              stills={[photo1.url, photo2.url, photo3.url]}
              title="Launch Kit"
              alts={[
                "Purl Soho Japanese Denim Cotton yarn skeins, original product photo",
                "Purl Soho denim cotton yarn in blue shades, original product photo",
                "Purl Soho denim cotton yarn detail, original product photo",
              ]}
              detail="3 photos → 7.8 sec reel · Purl Soho"
              video={featuredVideo.url}
              videoWebm={featuredWebm.url}
              poster={heroPoster.url}
            />
            <BeforeAfter
              stills={[jewelryFrame1.url, jewelryFrame2.url, jewelryFrame3.url]}
              imageLabel="Video frames"
              title="Gift Guide"
              alts={[
                "Katherine Grover Fine Jewellery gold jewelry, frame from the gift guide video",
                "Katherine Grover Fine Jewellery gift piece close-up, frame from the gift guide video",
                "Katherine Grover Fine Jewellery collection, frame from the gift guide video",
              ]}
              detail="8 sec reel · Katherine Grover Fine Jewellery"
              video={jewelryVideo.url}
              videoWebm={jewelryWebm.url}
              poster={jewelryPoster.url}
              format="169"
            />
          </div>
        </section>
        <Spotlight />
        <section id="features" className="home-section home-features">
          <Heading eyebrow="Features">Everything a reel needs, and nothing it doesn't.</Heading>
          <div className="home-features-grid">
            <article className="site-card home-feature home-feature-wide">
              <div>
                <h3>See every format while you edit</h3>
                <p>
                  Check your ad as a Story, square post and wide banner. Design once and every other size adapts
                  automatically, so your words and logo stay in view. Customize any size you want to fine-tune.
                </p>
              </div>
              <FormatShapes labelled />
            </article>
            {features.map((f) => (
              <article
                className={`site-card home-feature ${f.art === "export" ? "home-feature-blue" : ""}${FEATURE_PAIRS.has(f.art) ? " home-feature-pair" : ""}`}
                key={f.title}
              >
                <FeatureArt art={f.art} />
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="home-section home-proof">
          <div className="home-quote">
            <span className="home-quote-mark">“</span>
            <p>"{content.quote.quote}"</p>
            <div className="home-person">
              {content.quote.photo ? (
                <img
                  src={sizedPhotoSrc(photoSrc(content.quote.photo))}
                  srcSet={sizedPhotoSrcSet(photoSrc(content.quote.photo))}
                  sizes="238px"
                  alt={
                    content.quote.photo.alt ||
                    `${[content.quote.name, content.quote.role].filter(Boolean).join(", ")} logo`
                  }
                  width={238}
                  height={238}
                  loading="lazy"
                />
              ) : (
                <span> </span>
              )}
              <div>
                <b>{content.quote.name}</b>
                <small>{content.quote.role}</small>
              </div>
            </div>
          </div>
          <div className="home-stats">
            {[
              ["10 min", "to your first ad"],
              ["4", "formats from one edit"],
              ["10+", "ready-made templates"],
              ["0", "video skills needed"],
            ].map(([num, label], i) => (
              <div className="site-card" key={i}>
                <b>{num}</b>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>
        <section id="start" className="home-section home-closing">
          <div className="site-card home-closing-inner">
            <div className="home-closing-icon">
              <GravityPantsLogo size={64} />
            </div>
            <div className="home-closing-copy">
              <h2 className="site-h2">Your next reel is three photos away.</h2>
              <p className="site-lede">Bring three photos. We'll take it from there.</p>
              <div className="home-actions">
                <Primary cta="make-first-reel">Make your first reel</Primary>
                <Secondary to="/pricing" cta="view-plans">
                  View plans
                </Secondary>
              </div>
            </div>
            <div className="home-closing-orbit" aria-hidden="true">
              <span />
            </div>
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
