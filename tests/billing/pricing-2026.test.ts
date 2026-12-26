import { describe, expect, it } from "vitest";
import { ADDONS, COMPARE, EXPORT_PACKS, FAQ, FREE_CARD, PLANS, PRICING_DESCRIPTION, SALE_PLANS, TRIAL, cardRows, perReel, planById, priceFor, pricingOffers } from "@/lib/stillframe/plans-config";
import { PLAN_BY_PRICE } from "@/lib/stillframe/plan-map";
import { canUseWith, planTier, type Entitlements } from "@/lib/stillframe/plan";
import { canBuyPacks } from "@/lib/stillframe/billing.functions";

const active = (plan: string) => ({ plan, status: "active", current_period_end: null });
const ent = (tier: string | null, extra: Partial<Entitlements> = {}): Entitlements => ({ paid: tier != null, team: tier === "team", exports: null, tier, ...extra });

describe("plans", () => {
  it("Free: 6 exports, first clean", () => {
    expect(TRIAL.name).toBe("Free");
    expect(TRIAL.exports).toBe(6);
    expect(TRIAL.cleanExports).toBe(1);
  });
  it("prices and limits", () => {
    expect([planById("starter").monthly, planById("starter").yearly, planById("starter").monthlyExports]).toEqual([19, 190, 10]);
    expect([planById("simple").monthly, planById("simple").yearly, planById("simple").monthlyExports]).toEqual([35, 350, 10]);
    expect([planById("business").monthly, planById("business").yearly, planById("business").monthlyExports]).toEqual([49, 490, 30]);
    expect([planById("team").monthly, planById("team").yearly, planById("team").monthlyExports, planById("team").seats]).toEqual([129, 1290, 150, 5]);
  });
  it("yearly per-month equivalents", () => {
    expect(PLANS.map((p) => priceFor(p, "yearly").price)).toEqual(["$16", "$29", "$41", "$108"]);
    expect(priceFor(planById("simple"), "yearly").note).toBe("billed $350 yearly");
  });
  it("cost per reel at monthly price", () => {
    expect(PLANS.map(perReel)).toEqual(["$1.90", "$3.50", "$1.63", "$0.86"]);
  });
  it("packs: 5/$25, 10/$45, 20/$80", () => {
    expect(EXPORT_PACKS.map((p) => [p.exports, p.price])).toEqual([[5, 25], [10, 45], [20, 80]]);
  });
  it("HTML5 row: only Team among plans on sale", () => {
    const row = COMPARE.flatMap((g) => g.rows).find((r) => r.label === "HTML5")!;
    expect(row.cells).toEqual([false, false, true]);
  });
  it("Starter prices map to the starter plan", () => {
    expect(PLAN_BY_PRICE.starter_monthly).toBe("starter");
    expect(PLAN_BY_PRICE.starter_yearly).toBe("starter_yearly");
  });
});

describe("pricing page copy", () => {
  const texts = (c: Parameters<typeof cardRows>[0]) => cardRows(c).map((r) => r.text);
  it("Free card", () => {
    expect(texts(FREE_CARD)).toEqual([
      "1 seat · 6 exports in total (first without a watermark, then 5 watermarked) · 1 GB storage",
      "MP4 and GIF, all 5 aspect ratios plus custom",
      "Google Fonts, logo, color and font brand settings, templates, duplicate, save as template",
      "1 AI draft from a product link",
      "Your Aimanté page",
    ]);
  });
  it("Starter card", () => {
    expect(texts(planById("starter").card)).toEqual([
      "1 seat · 10 exports a month · 10 GB storage · no watermark",
      "Everything in Free, plus:",
      "AI headlines and product-link drafts (up to 20 a month), creative brief",
      "1 named brand kit with text style and voice",
      "Aimanté full page with unlimited reels, plus Aimanté insights",
    ]);
  });
  it("Team card: lead line, badge and bullets", () => {
    const team = planById("team");
    expect(team.badge).toBe("Best for brands running ads");
    expect(team.card.lead).toBe("Publish to Shopify, Klaviyo, Meta Ads and Google Ads, and see your results in one place.");
    expect(texts(team.card)).toEqual([
      "5 seats (you + 4 teammates), extra seats $19/month or $190/year each · 150 shared exports a month · 50 GB storage",
      "Everything in Starter, plus:",
      "Shopify, Klaviyo, Meta Ads and Google Ads connections: send reels to product pages and email libraries, publish paused Meta ads and manage spend",
      "Google Ads: send reels to YouTube, Shorts, Discover and Gmail as paused Demand Gen ads",
      "Unified Results with Meta and Google Ads reporting",
      "HTML5 export for display ads",
      "Unlimited AI drafts from a product link",
      "Unlimited named brand kits, shared brand kits and shared templates",
      "Priority support (reply within 6 hours)",
    ]);
  });
  it("add-ons", () => {
    expect(ADDONS.map((a) => `${a.title}: ${a.text}`)).toEqual([
      "Export packs: 5 for $25, 10 for $45, 20 for $80. Paid plans. Never expire.",
      "Extra storage: +10 GB for $5/month.",
      "Extra Team seats: $19/month or $190/year each.",
      "Registered nonprofits: 10% off.",
    ]);
  });
  it("comparison table has three columns and no Business", () => {
    for (const r of COMPARE.flatMap((g) => g.rows)) expect(r.cells).toHaveLength(3);
    // The retirement FAQ explains Business; it must not appear as a plan for sale.
    const shown = JSON.stringify([COMPARE, ADDONS, FREE_CARD, SALE_PLANS, FAQ.filter((f) => f.q !== "What happened to the Business plan?"), PRICING_DESCRIPTION]);
    expect(shown).not.toMatch(/business/i);
    expect(shown).not.toContain("contact us");
  });
  it("structured data lists monthly and yearly prices for Starter and Team", () => {
    const offers = pricingOffers("https://example.test/pricing");
    expect(offers.map((o) => [o.name, o.price])).toEqual([
      ["Free plan", "0"],
      ["Starter plan, monthly", "19"],
      ["Starter plan, yearly", "190"],
      ["Team plan, monthly", "129"],
      ["Team plan, yearly", "1290"],
    ]);
    expect(PRICING_DESCRIPTION).toBe("Free, Starter from $19 a month and Team from $129 a month. Shopify, Klaviyo, Meta Ads and Google Ads publishing with Results on Team. No card needed to start.");
  });
});

describe("gates", () => {
  it("packs only for paid plans", () => {
    expect(canBuyPacks({ plan: "trial", status: "trialing" })).toBe(false);
    expect(canBuyPacks(active("starter"))).toBe(true);
    expect(canBuyPacks(active("business_yearly"))).toBe(true);
    expect(canBuyPacks({ plan: "trial", status: "trialing" }, true)).toBe(true);
  });
  it("starter is a paid tier", () => {
    expect(planTier(active("starter_yearly"))).toBe("starter");
  });
  it("HTML5 only on Business and Team", () => {
    expect(canUseWith(ent(null, { trial: true }), "html5")).toBe(false);
    expect(canUseWith(ent("starter"), "html5")).toBe(false);
    expect(canUseWith(ent("simple"), "html5")).toBe(false);
    expect(canUseWith(ent("business"), "html5")).toBe(true);
    expect(canUseWith(ent("team"), "html5")).toBe(true);
  });
  it("Simple and Business are no longer sold but still exist for existing subscribers", () => {
    expect(SALE_PLANS.map((p) => p.id)).toEqual(["starter", "team"]);
    expect(planById("simple").monthlyExports).toBe(10);
  });
});

describe("Google Ads on pricing", () => {
  it("lists Channels rows in order, Team only, including Campaign Monitor drafts", () => {
    const g = COMPARE.find((c) => c.group === "Channels & publishing")!;
    expect(g.rows.map((r) => r.label)).toEqual([
      "Connect Shopify, Klaviyo, Meta Ads & Google Ads",
      "Send reels to Shopify product pages and Klaviyo email libraries",
      "Publish paused Meta ads and manage spend",
      "Send reels to Google Ads as paused Demand Gen ads (YouTube, Shorts, Discover, Gmail)",
      "Uploads to your YouTube channel for Google video ads",
      "Unified Results with Meta and Google Ads reporting",
      "Create Campaign Monitor email drafts with GIFs (no automatic sending)",
    ]);
    for (const r of g.rows) expect(r.cells).toEqual([false, false, true]);
  });
  it("answers the Google questions", () => {
    const qs = FAQ.map((f) => f.q);
    expect(qs).toContain("Which plan includes Shopify, Klaviyo, Meta Ads and Google Ads?");
    expect(FAQ.find((f) => f.q === "Do you charge extra to run Meta or Google ads?")!.a).toBe("No. Your ad spend is billed by Meta or Google directly to your ad account. Gravity Pants never adds a fee to it.");
    expect(qs.indexOf("Can a Google ad go live by mistake?")).toBe(qs.indexOf("Can a Meta ad go live by mistake?") + 1);
  });
});
