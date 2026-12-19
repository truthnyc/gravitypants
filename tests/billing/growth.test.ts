import { describe, expect, it } from "vitest";
import { packNudge, packNudgeText, teamTrialDaysLeft, teamTrialHint, teamTrialLabel, LINK_DRAFT_UPSELL, TEAM_TRIAL_CTA } from "@/lib/stillframe/growth";
import { PACK_NUDGE, TEAM_TRIAL } from "@/lib/stillframe/plans-config";
import { planTier } from "@/lib/stillframe/plan";

const DAY = 86_400_000;
const now = Date.parse("2027-03-01T12:00:00Z");
const at = (daysAgo: number) => new Date(now - daysAgo * DAY).toISOString();
const buy = (id: string, daysAgo: number, cents: number) => ({ id, amount_cents: cents, created_at: at(daysAgo) });

describe("pack-to-Team nudge", () => {
  it("uses the owner's numbers: 2nd pack within 60 days", () => {
    expect(PACK_NUDGE).toEqual({ purchases: 2, windowDays: 60 });
  });
  it("stays hidden after one pack", () => {
    expect(packNudge([buy("a", 1, 2500)], { tier: "starter", now })).toBeNull();
  });
  it("shows after the 2nd pack inside 60 days, with the total spent", () => {
    expect(packNudge([buy("a", 59, 2500), buy("b", 0, 4500)], { tier: "starter", now })).toEqual({ key: "b", count: 2, spentCents: 7000 });
  });
  it("stays hidden when the two packs are more than 60 days apart", () => {
    expect(packNudge([buy("a", 62, 2500), buy("b", 1, 4500)], { tier: "starter", now })).toBeNull();
  });
  it("is for Starter only: not Team, a Team trial, legacy plans or Free", () => {
    const two = [buy("a", 10, 2500), buy("b", 0, 2500)];
    for (const tier of ["team", "business", "simple", null]) expect(packNudge(two, { tier, now })).toBeNull();
  });
  it("stays dismissed until another pack is bought", () => {
    const two = [buy("a", 10, 2500), buy("b", 5, 2500)];
    expect(packNudge(two, { tier: "starter", now, dismissedAt: at(4) })).toBeNull();
    expect(packNudge([...two, buy("c", 1, 8000)], { tier: "starter", now, dismissedAt: at(4) })).toEqual({ key: "c", count: 3, spentCents: 13000 });
  });
  it("words the banner as asked", () => {
    expect(packNudgeText(7000)).toBe("You've spent $70 on packs. Team gives you 150 exports a month plus publishing to Shopify, Klaviyo, Meta and Google Ads.");
    expect(TEAM_TRIAL_CTA).toBe("Try Team free for 14 days");
  });
});

describe("Team trial", () => {
  it("is 14 days and needs 3 exported reels", () => {
    expect(TEAM_TRIAL).toEqual({ days: 14, minExports: 3 });
  });
  it("counts the days left and ends at zero", () => {
    expect(teamTrialDaysLeft(new Date(now + 14 * DAY).toISOString(), now)).toBe(14);
    expect(teamTrialDaysLeft(new Date(now + 8.2 * DAY).toISOString(), now)).toBe(9);
    expect(teamTrialDaysLeft(new Date(now - 1000).toISOString(), now)).toBe(0);
    expect(teamTrialLabel(new Date(now + 8.2 * DAY).toISOString(), now)).toBe("Team trial · 9 days left");
    expect(teamTrialLabel(new Date(now + 0.5 * DAY).toISOString(), now)).toBe("Team trial · ends today");
  });
  it("gives Team access while it runs and Starter again once it ends", () => {
    const starter = { plan: "starter", status: "active", current_period_end: new Date(Date.now() + 20 * DAY).toISOString() };
    const ends = new Date(Date.now() + 3 * DAY).toISOString();
    expect(planTier({ ...starter, comp_plan: "team", comp_until: ends })).toBe("team");
    const over = new Date(Date.now() - 1000).toISOString();
    expect(planTier({ ...starter, comp_plan: "team", comp_until: over })).toBe("starter");
  });
  it("says what is still needed", () => {
    expect(teamTrialHint({ reason: "needs_exports", exports: 1 })).toBe("Export 2 more reels to unlock a free 14-day Team trial.");
    expect(teamTrialHint({ reason: "needs_exports", exports: 2 })).toBe("Export 1 more reel to unlock a free 14-day Team trial.");
    expect(teamTrialHint({ reason: "not_starter", exports: 9 })).toBeNull();
  });
});

describe("free product-link draft", () => {
  it("offers Starter's allowance once the free draft is used", () => {
    expect(LINK_DRAFT_UPSELL).toBe("Upgrade to Starter for 20 product-link drafts a month.");
  });
});
