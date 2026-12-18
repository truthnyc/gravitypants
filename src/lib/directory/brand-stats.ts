/** Pure helpers for the Organic results dashboard (shared by server and tests). */
import { INSIGHTS_TIERS } from "@/lib/stillframe/plans-config";

/** Plans with Aimanté insights, from the plan file. */
export const STATS_TIERS = INSIGHTS_TIERS;

export function statsAllowed(tier: string | null | undefined, admin = false): boolean {
  return admin || (tier != null && STATS_TIERS.includes(tier));
}

export function clickRate(clicks: number, views: number): number {
  return views > 0 ? clicks / views : 0;
}

/** Estimated revenue from shop clicks: clicks × conversion rate × average order value. */
export const DEFAULT_AOV = 75;
export const DEFAULT_CONVERSION = 0.025;
export function estimateRevenue(clicks: number, aov = DEFAULT_AOV, conversion = DEFAULT_CONVERSION): number {
  if (clicks <= 0 || aov <= 0 || conversion <= 0) return 0;
  return clicks * conversion * aov;
}

export type StatRow = { name: string; views: number; saves: number; clicks: number; rate: number };

export function rankRows(rows: Omit<StatRow, "rate">[]): StatRow[] {
  return rows.map((r) => ({ ...r, rate: clickRate(r.clicks, r.views) }))
    .sort((a, b) => b.views - a.views || b.clicks - a.clicks);
}

export function tipFor(moods: StatRow[]): string | null {
  const best = moods.filter((m) => m.views >= 5).sort((a, b) => b.rate - a.rate)[0];
  return best && best.clicks > 0 ? `Your ${best.name} reels get the most clicks. Try making another.` : null;
}
