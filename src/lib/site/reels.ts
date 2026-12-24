import { CATEGORIES, normalizeCategory } from "@/lib/directory/directory";

export type ReelFormat = "916" | "45" | "11" | "54" | "169";
/** Display-only formats a measured video can fall into beyond the stored ones. */
export type ThumbFormat = ReelFormat | "45" | "54";
/** Nearest display format for a measured video ratio (width / height). */
export function ratioToFormat(ratio: number): ThumbFormat {
  if (ratio < 0.75) return "916";
  if (ratio < 0.95) return "45";
  if (ratio < 1.15) return "11";
  if (ratio < 1.45) return "54";
  return "169";
}
/** Website reels use the shared brand categories; older values remain readable. */
export type ReelCategory = string;
export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c, c]));
export const categoryLabel = (c: string) => normalizeCategory(c) ?? c.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());

/** A brand reel managed from /admin/reels; drives home, Examples and Showcase. */
export type SiteReel = {
  id: string;
  brand: string;
  /** Slug of the matching Directory brand page (/directory/<slug>), when one exists. */
  brandSlug: string | null;
  title: string;
  /** Title shown on Aimanté instead of the template-style title; empty means the brand name. */
  displayTitle?: string | null;
  description?: string;
  href: string | null;
  category: ReelCategory;
  format: ReelFormat;
  seconds: number;
  photos: number;
  video: string;
  videoWebm: string | null;
  poster: string | null;
  /** Small clip for thumbnails; missing means thumbnails play the full video. */
  preview?: string | null;
  /** Small still stored beside the preview clip; missing means thumbnails show the full poster. */
  previewPoster?: string | null;
  /** "studio" = admin-uploaded site reel; "client" = featured Directory reel. Missing means studio. */
  source?: "studio" | "client";
  /** When the reel was published (ISO); used for search video results. */
  uploadDate?: string;
};

/** Where the small still of a preview clip is kept: same name, .webp. */
export function previewPosterPath(preview: string) {
  return preview.replace(/\.[^./]+$/, ".webp");
}

/** Files uploaded from the admin form are stored as `site-reels:<path>`. */
export const REEL_PREFIX = "site-reels:";
export const FORMAT_LABEL: Record<ReelFormat, string> = { "916": "9:16", "45": "4:5", "11": "1:1", "54": "5:4", "169": "16:9" };

/** Aimanté reel title: the set display title, otherwise the brand name — never the template name. */
export const aimanteTitle = (r: { displayTitle?: string | null; title?: string | null; brand: string }) => r.displayTitle?.trim() || r.title?.trim() || r.brand;
