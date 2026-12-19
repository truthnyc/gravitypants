import { PACK_NUDGE, PLAN_LIMITS, TEAM_TRIAL } from "./plans-config";

const DAY = 86_400_000;

export type PackPurchase = { id: string; amount_cents: number; created_at: string };
export type PackNudge = { key: string; spentCents: number; count: number };

/**
 * The pack-to-Team banner. Shown to Starter only, once the newest pack purchase has enough company inside the window,
 * until it is dismissed; a later purchase brings it back.
 */
export function packNudge(purchases: PackPurchase[], o: { tier: string | null | undefined; dismissedAt?: string | null; now?: number }): PackNudge | null {
  if (o.tier !== "starter" || purchases.length === 0) return null;
  const now = o.now ?? Date.now();
  const window = PACK_NUDGE.windowDays * DAY;
  const sorted = [...purchases].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const latest = sorted[sorted.length - 1]!;
  const at = Date.parse(latest.created_at);
  if (now - at > window) return null;
  if (o.dismissedAt && Date.parse(o.dismissedAt) >= at) return null;
  const recent = sorted.filter((p) => at - Date.parse(p.created_at) <= window);
  if (recent.length < PACK_NUDGE.purchases) return null;
  return { key: latest.id, count: recent.length, spentCents: recent.reduce((n, p) => n + p.amount_cents, 0) };
}

export const packNudgeText = (spentCents: number) =>
  `You've spent $${Math.round(spentCents / 100).toLocaleString("en-US")} on packs. Team gives you ${PLAN_LIMITS.team.exports} exports a month plus publishing to Shopify, Klaviyo, Meta and Google Ads.`;

/** Shown to Free once its product-link draft is used. */
export const LINK_DRAFT_UPSELL = `Upgrade to Starter for ${PLAN_LIMITS.starter.linkDrafts} product-link drafts a month.`;

export const TEAM_TRIAL_CTA = `Try Team free for ${TEAM_TRIAL.days} days`;

export type TeamTrialStatus = {
  eligible: boolean; active: boolean; used: boolean; started?: boolean; ends_at?: string | null; exports: number;
  reason: "active" | "used" | "covered" | "not_starter" | "needs_exports" | "not_owner" | "no_access" | null;
};

/** Whole days left, counting the current day; 0 once it has ended. */
export function teamTrialDaysLeft(endsAt: string | null | undefined, now = Date.now()): number {
  if (!endsAt) return 0;
  return Math.max(0, Math.ceil((Date.parse(endsAt) - now) / DAY));
}

export function teamTrialLabel(endsAt: string | null | undefined, now = Date.now()): string {
  const d = teamTrialDaysLeft(endsAt, now);
  return d <= 1 ? "Team trial · ends today" : `Team trial · ${d} days left`;
}

/** Why a Starter workspace cannot start the trial yet, in plain words; null when nothing useful can be said. */
export function teamTrialHint(s: Pick<TeamTrialStatus, "reason" | "exports">): string | null {
  if (s.reason === "needs_exports") {
    const left = Math.max(1, TEAM_TRIAL.minExports - s.exports);
    return `Export ${left} more ${left === 1 ? "reel" : "reels"} to unlock a free ${TEAM_TRIAL.days}-day Team trial.`;
  }
  if (s.reason === "not_owner") return "Only the workspace owner can start the Team trial.";
  return null;
}
