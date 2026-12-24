import photo1 from "@/assets/site/purl-soho-photo-1.webp.asset.json";
import { TRIAL } from "@/lib/stillframe/plans-config";
import photo2 from "@/assets/site/purl-soho-photo-2.webp.asset.json";
import photo3 from "@/assets/site/purl-soho-photo-3.webp.asset.json";
import videoAsset from "@/assets/site/example-of-the-week.mp4.asset.json";
import webmAsset from "@/assets/site/example-of-the-week.webm.asset.json";
import posterAsset from "@/assets/site/example-of-the-week-poster.webp.asset.json";
import { FORMAT_LABEL, type SiteReel } from "./reels";
import { z } from "zod";

/** A photo is a bundled/CDN url or an uploaded `site-reels:<path>` ref; `src` is the viewable link. */
export type SitePhoto = { ref: string; alt: string; src?: string };

export const HERO_PHOTOS_MAX = 6;
export const homeBannerPhotosSchema = z.array(z.object({
  ref: z.string().max(1000).refine((u) => u.startsWith("site-reels:") || u.startsWith("/") || u.startsWith("https://"), "Bad file"),
  alt: z.string().trim().max(200),
})).min(1).max(HERO_PHOTOS_MAX);

export type HomeHero = {
  announcement: string; announcementLink: string;
  line1: string; line2: string; lede: string;
  primary: string; secondary: string; note: string;
  reelId: string | null; photos: SitePhoto[];
  /** Blank space above / below the banner, in pixels. */
  spaceTop: number; spaceBottom: number;
};
export type ExampleOfWeek = { reelId: string | null; title: string; description: string; photos: SitePhoto[] };
export type HomeQuote = { quote: string; name: string; role: string; photo: SitePhoto | null };
/** Settings for the "Made with Gravity Pants" reel carousel on the home page. maxReels 0 = all. */
export type HomeCarousel = { visible: boolean; eyebrow: string; heading: string; maxReels: number; loop: boolean; speedSeconds: number };

/** One full trip through the carousel takes this many seconds. The admin slider stays inside these bounds. */
export const CAROUSEL_SPEED_MIN = 20;
export const CAROUSEL_SPEED_MAX = 300;
export const CAROUSEL_SPEED_DEFAULT = 70;

/** Keep a stored or typed speed inside the supported range, falling back to the default. */
export function carouselSpeed(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return CAROUSEL_SPEED_DEFAULT;
  return Math.min(CAROUSEL_SPEED_MAX, Math.max(CAROUSEL_SPEED_MIN, n));
}

/** Blank space above and below the home banner, in pixels. The admin fields stay inside these bounds. */
export const HERO_SPACE_MIN = 0;
export const HERO_SPACE_MAX = 200;
export const HERO_SPACE_DEFAULT = 32;

/** Keep a stored or typed banner space inside the supported range, falling back to the default. */
export function heroSpace(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return HERO_SPACE_DEFAULT;
  return Math.min(HERO_SPACE_MAX, Math.max(HERO_SPACE_MIN, n));
}

/** Phones use half the saved banner spacing without changing the saved values. */
export function heroSpacing(value: unknown) {
  const desktop = heroSpace(value);
  return { desktop, mobile: desktop / 2 };
}
/** The small "Exported" card beside the hero phone. Empty fields are hidden. */
export type HomeExported = { visible: boolean; label: string; chips: string[]; note: string };
export type HomepageContent = { hero: HomeHero; example: ExampleOfWeek; quote: HomeQuote; carousel: HomeCarousel; exported: HomeExported };

const purl: SitePhoto[] = [
  { ref: photo1.url, alt: "Purl Soho Japanese Denim Cotton yarn product photo" },
  { ref: photo2.url, alt: "Purl Soho knitted denim cotton sweater photo" },
  { ref: photo3.url, alt: "Purl Soho denim cotton yarn skeins photo" },
];

export const DEFAULT_HERO: HomeHero = {
  announcement: "New · Publish reels to Google Ads", announcementLink: "",
  line1: "Photos in.", line2: "Reels out.",
  lede: "Turn your photos into video ads, Reels and GIFs. Add a few images and Gravity Pants makes a short video with your words, logo and colors, sized for Instagram, TikTok and Facebook.",
  primary: "Make your first reel", secondary: "Watch examples",
  note: "Free first reel · No credit card · No watermark",
  reelId: null, photos: purl,
  spaceTop: HERO_SPACE_DEFAULT, spaceBottom: HERO_SPACE_DEFAULT,
};
export const DEFAULT_EXAMPLE: ExampleOfWeek = {
  reelId: null, title: "Japanese Denim Cotton",
  description: "A Purl Soho ad, from textured yarn and product details to a simple invitation to shop.",
  photos: purl,
};
export const DEFAULT_QUOTE: HomeQuote = {
  quote: "A few product photos, and a finished Instagram reel in minutes. It looks like our brand, not a template.",
  name: "",
  role: "Purl Soho",
  photo: null,
};
export const DEFAULT_CAROUSEL: HomeCarousel = {
  visible: true,
  eyebrow: "Made with Gravity Pants",
  heading: "Every one of these started as a few photos.",
  maxReels: 0,
  loop: true,
  speedSeconds: CAROUSEL_SPEED_DEFAULT,
};
export const DEFAULT_EXPORTED: HomeExported = {
  visible: true,
  label: "Exported",
  chips: ["9:16", "4:5", "1:1", "5:4", "16:9"],
  note: "MP4, GIF + HTML5 ready (HTML5 on Team)",
};
export const DEFAULT_CONTENT: HomepageContent = { hero: DEFAULT_HERO, example: DEFAULT_EXAMPLE, quote: DEFAULT_QUOTE, carousel: DEFAULT_CAROUSEL, exported: DEFAULT_EXPORTED };

export const photoSrc = (p: SitePhoto) => p.src ?? p.ref;

/**
 * Banner text a visitor should actually see. Any field left empty (or only spaces)
 * is trimmed to nothing so the home page can skip it instead of showing a blank row.
 */
export function heroCopy(hero: HomeHero) {
  const t = (v: string | null | undefined) => (v ?? "").trim();
  const announcement = t(hero.announcement);
  const announcementLink = t(hero.announcementLink);
  const line1 = t(hero.line1);
  const line2 = t(hero.line2);
  const primary = t(hero.primary);
  const secondary = t(hero.secondary);
  return {
    announcement,
    announcementLink,
    showAnnouncement: Boolean(announcement || announcementLink),
    line1,
    line2,
    hasHeadline: Boolean(line1 || line2),
    lede: t(hero.lede),
    primary,
    secondary,
    showActions: Boolean(primary || secondary),
    note: t(hero.note),
  };
}

/** The video shown for a section: the chosen published reel, else the bundled Purl Soho reel. */
export type FeaturedVideo = { video: string; videoWebm?: string; preview?: string; poster: string; format: SiteReel["format"]; label: string; chips: string[]; caption: string };
export function featuredVideo(reelId: string | null, reels: SiteReel[], photoCount: number): FeaturedVideo {
  const r = reelId ? reels.find((x) => x.id === reelId) : undefined;
  if (!r) return { video: videoAsset.url, videoWebm: webmAsset.url, poster: posterAsset.url, format: "916", label: "Purl Soho Japanese Denim Cotton video ad", chips: [`${photoCount || 3} photos`, "7.8 sec", "9:16", "Purl Soho"], caption: `Purl Soho · Japanese Denim Cotton · ${photoCount || 3} photos · 7.8 sec` };
  return {
    video: r.video, ...(r.videoWebm ? { videoWebm: r.videoWebm } : {}), ...(r.preview ? { preview: r.preview } : {}), poster: r.previewPoster ?? r.poster ?? posterAsset.url,
    format: r.format, label: `${r.brand} ${r.title} video ad`,
    chips: [`${r.photos} ${r.photos === 1 ? "photo" : "photos"}`, `${r.seconds} sec`, FORMAT_LABEL[r.format], r.brand],
    caption: [r.brand, r.title, `${r.photos} ${r.photos === 1 ? "photo" : "photos"}`, `${r.seconds} sec`].map((x) => String(x ?? "").trim()).filter(Boolean).join(" · "),
  };
}

/** A quote is shown only with a real person and company beside it; an unattributed quote never appears. */
export const quoteAttributed = (q: HomeQuote) => Boolean(q.quote.trim() && q.name.trim() && q.role.trim());

const FEATURED_BRANDS_FIRST = ["Purl Soho", "Beni Rugs", "Aro Shoes", "French Bloom"];
/**
 * Brands to name under the examples heading: only ones whose reels are in the strip, preferred names first.
 * The wording beside it says "featuring", because most of these reels were made by Gravity Pants, not by the brand.
 */
export function featuredBrandNames(inStrip: string[], max = 4): string[] {
  const present = [...new Set(inStrip.map((b) => b.trim()).filter(Boolean))];
  const first = FEATURED_BRANDS_FIRST.filter((b) => present.includes(b));
  return [...first, ...present.filter((b) => !first.includes(b))].slice(0, max);
}

/** Homepage numbers, each read from the product: ratios from the export sizes, exports from the Free plan. */
export const HOME_STATS: [string, string][] = [
  [String(DEFAULT_EXPORTED.chips.length), "aspect ratios, plus custom sizes"],
  ["4", "formats from one edit"],
  [String(TRIAL.exports), "exports on Free, the first without a watermark"],
  ["0", "video skills needed"],
];
