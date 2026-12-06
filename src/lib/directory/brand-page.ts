export function showBrandConceptNotice(affiliated: boolean | null | undefined) {
  return affiliated === false;
}

export function relatedBrandReason(current: { category: string; moods: string[] }, other: { category: string; moods: string[] }) {
  return other.moods.find((m) => current.moods.includes(m)) ?? (other.category === current.category ? other.category : null);
}

/** The line under a related brand's name is always that brand's own category. */
export function relatedLabel(other: { category: string | null | undefined }) {
  return other.category ?? "";
}

/** Primary live reel: featured first, then newest publication, with a stable id tie-break. */
export function pickPrimaryReel<T extends { id: string; featured: boolean; publishedAt: string | null }>(reels: T[]): T | null {
  return [...reels].sort((a, b) => Number(b.featured) - Number(a.featured)
    || (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "")
    || a.id.localeCompare(b.id))[0] ?? null;
}
/** "Discover more brands": up to `n` other brands ranked by shared moods (ties: same category, then random),
 *  then filled with same-category brands, then random brands. */
export function pickDiscoverBrands<T extends { slug: string; category: string; moods: string[] }>(
  current: { slug: string; category: string; moods: string[] }, others: T[], n = 6, rand: () => number = Math.random,
): T[] {
  const mine = new Set(current.moods.map((m) => m.toLowerCase()));
  const scored = others.filter((o) => o.slug !== current.slug).map((o) => ({
    o, shared: new Set(o.moods.map((m) => m.toLowerCase()).filter((m) => mine.has(m))).size,
    same: o.category === current.category ? 1 : 0, r: rand(),
  }));
  scored.sort((a, b) => (Math.min(b.shared, 1) - Math.min(a.shared, 1)) || (b.shared - a.shared) || (b.same - a.same) || (a.r - b.r));
  return scored.slice(0, n).map((s) => s.o);
}
