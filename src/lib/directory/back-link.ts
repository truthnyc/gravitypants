import { categoryFromSlug, categorySlug } from "./directory";

/** The single home-page category filter carried onto brand pages as `from`, read from the current page's search (home `category`, brand `from`, stage `categories`). */
export function carryFrom(prev: Record<string, unknown>): { from?: string } {
  const raw = [prev["from"], prev["category"], prev["categories"]].find((v) => typeof v === "string" && v) as string | undefined;
  if (!raw || raw.includes(",")) return {};
  const cat = categoryFromSlug(raw);
  return cat ? { from: categorySlug(cat) } : {};
}

/** Back link target: always the home page, with the category filter when one is known. */
export function backToBrands(from: string | undefined): { label: string; search: { category?: string } } {
  const cat = from && !from.includes(",") ? categoryFromSlug(from) : null;
  return cat ? { label: `← Back to ${cat}`, search: { category: categorySlug(cat) } } : { label: "← Back to brands", search: {} };
}
