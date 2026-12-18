
/**
 * The one place prices, limits and features for every plan are defined.
 * Read by the public /pricing page and by the app's plan checks (plan.ts, plan-map.ts).
 * The payment provider prices and the SQL export_status limits must match these numbers.
 */
export type PlanId = "starter" | "simple" | "business" | "team";
export type Billing = "monthly" | "yearly";
/** Plan family a workspace is on. "free" has no subscription; "simple" and "business" are legacy. */
export type Tier = "free" | PlanId;

/** Every limit and switch for a plan. `null` means unlimited. SQL enforces the same numbers (public.plan_limits). */
export type PlanLimits = {
  seats: number;
  /** Exports per billing month, or in total when `exportsLifetime`. */
  exports: number;
  exportsLifetime: boolean;
  /** Free only: how many of the lifetime exports carry no watermark. */
  cleanExports: number | null;
  storageGb: number;
  /** Product-link AI drafts per billing month, or in total when `linkDraftsLifetime`. */
  linkDrafts: number | null;
  linkDraftsLifetime: boolean;
  aiCopy: boolean;
  creativeBrief: boolean;
  namedKits: number | null;
  sharedKits: boolean;
  sharedTemplates: boolean;
  html5: boolean;
  insights: boolean;
  integrations: boolean;
  prioritySupport: boolean;
};

export const PLAN_LIMITS: Record<Tier, PlanLimits> = {
  free: { seats: 1, exports: 6, exportsLifetime: true, cleanExports: 1, storageGb: 1, linkDrafts: 1, linkDraftsLifetime: true, aiCopy: false, creativeBrief: false, namedKits: 0, sharedKits: false, sharedTemplates: false, html5: false, insights: false, integrations: false, prioritySupport: false },
  starter: { seats: 1, exports: 10, exportsLifetime: false, cleanExports: null, storageGb: 10, linkDrafts: 20, linkDraftsLifetime: false, aiCopy: true, creativeBrief: true, namedKits: 1, sharedKits: false, sharedTemplates: false, html5: false, insights: true, integrations: false, prioritySupport: false },
  team: { seats: 5, exports: 150, exportsLifetime: false, cleanExports: null, storageGb: 50, linkDrafts: null, linkDraftsLifetime: false, aiCopy: true, creativeBrief: true, namedKits: null, sharedKits: true, sharedTemplates: true, html5: true, insights: true, integrations: true, prioritySupport: true },
  // Legacy plans: existing subscribers only, never offered for new purchases.
  business: { seats: 1, exports: 30, exportsLifetime: false, cleanExports: null, storageGb: 20, linkDrafts: null, linkDraftsLifetime: false, aiCopy: true, creativeBrief: true, namedKits: null, sharedKits: false, sharedTemplates: false, html5: true, insights: true, integrations: false, prioritySupport: false },
  simple: { seats: 1, exports: 10, exportsLifetime: false, cleanExports: null, storageGb: 5, linkDrafts: null, linkDraftsLifetime: false, aiCopy: true, creativeBrief: true, namedKits: null, sharedKits: false, sharedTemplates: false, html5: false, insights: false, integrations: false, prioritySupport: false },
};
/** `business_legacy` is the Business plan kept for existing subscribers. */
export const BUSINESS_LEGACY = PLAN_LIMITS.business;

const TIERS = Object.keys(PLAN_LIMITS) as Tier[];
/** "team_yearly" -> "team"; trial, none or anything unknown -> "free". */
export function tierOf(plan: string | null | undefined): Tier {
  const family = (plan ?? "").replace(/_yearly$/, "");
  return (TIERS as string[]).includes(family) && family !== "free" ? (family as Tier) : "free";
}
export const limitsFor = (plan: string | null | undefined): PlanLimits => PLAN_LIMITS[tierOf(plan)];
const tiersWith = (f: (l: PlanLimits) => boolean): readonly string[] => TIERS.filter((t) => t !== "free" && f(PLAN_LIMITS[t]));

const FREE = PLAN_LIMITS.free;
export const TRIAL = {
  name: "Free",
  exports: FREE.exports, // in total, no time limit
  cleanExports: FREE.cleanExports ?? 0, // the first export has no watermark
  watermark: true, // exports after the clean one
  blurb: `Your first reel free, no watermark. Then ${FREE.exports - (FREE.cleanExports ?? 0)} more watermarked exports. No credit card.`,
} as const;

/** Extra export packs: never expire, paid plans only (checked server-side in createTopUpSession).
 *  Ids are payment price ids; the webhook credits `exports` for the matching id. */
export const EXPORT_PACKS = [
  { id: "extra_exports_5", exports: 5, price: 25 },
  { id: "extra_exports_10", exports: 10, price: 45 },
  { id: "extra_exports_20", exports: 20, price: 80 },
] as const;
export type ExportPackId = (typeof EXPORT_PACKS)[number]["id"];
export const PACKS_LINE = "Extra exports: 5 for $25, 10 for $45, 20 for $80";

export const YEARLY_LABEL = "2 months free";

/** Monthly storage add-on: paid plans only, stackable. */
export const STORAGE_ADDON = { priceId: "storage_10gb_monthly", gb: 10, price: 5, max: 20 } as const;

/** Extra Team seats: a quantity on the seat price that matches the Team subscription's interval. */
export const SEAT_ADDON = {
  monthly: { priceId: "team_seat_monthly", price: 19 },
  yearly: { priceId: "team_seat_yearly", price: 190 },
  max: 45,
} as const;
export const SEAT_PRICE_IDS: readonly string[] = [SEAT_ADDON.monthly.priceId, SEAT_ADDON.yearly.priceId];
/** The seat price for a Team subscription billed per `interval` ("month" | "year"). */
export const seatPriceFor = (interval: string) => (interval === "year" ? SEAT_ADDON.yearly : SEAT_ADDON.monthly);
export const SEAT_LINE = `Extra seats $${SEAT_ADDON.monthly.price}/month or $${SEAT_ADDON.yearly.price}/year each`;

/** Coupons, created in each payment environment with these exact ids. Each is tied to one price. */
export const COUPONS = {
  founding: { id: "FOUNDING", name: "Founding member", amountOff: 40, duration: "forever", months: null, maxRedemptions: 250, priceId: "starter_yearly" },
  businessToTeam: { id: "BUSINESS_TO_TEAM", name: "Business to Team", amountOff: 80, duration: "repeating", months: 6, maxRedemptions: null, priceId: "team_monthly" },
} as const;
export type CouponKey = keyof typeof COUPONS;
/** The coupon a checkout or plan switch may use, or null. Price-level rules live here because coupons only restrict by product. */
export function couponFor(key: CouponKey | null | undefined, priceId: string, fromTier?: string | null) {
  if (!key) return null;
  const c = COUPONS[key];
  if (c.priceId !== priceId) return null;
  if (key === "businessToTeam" && fromTier !== "business") return null;
  return c;
}

/** Plan families that may buy export packs. */
export const PACK_TIERS: readonly string[] = tiersWith(() => true);
/** Plan families with at least one named brand kit (style and voice). */
export const NAMED_KIT_TIERS: readonly string[] = tiersWith((l) => l.namedKits !== 0);
/** Plan families with HTML5 export. */
export const HTML5_TIERS: readonly string[] = tiersWith((l) => l.html5);
/** Plan families with Aimanté insights. */
export const INSIGHTS_TIERS: readonly string[] = tiersWith((l) => l.insights);

export const REFERRAL_NOTE = "Give a reel, get a reel. Share your referral link: when a friend signs up and exports their first reel, you get 1 free export with no watermark.";

export type PlanConfig = {
  id: PlanId;
  name: string;
  tagline: string;
  seats: number;
  monthlyExports: number;
  sharedExports: boolean;
  monthly: number; // dollars
  yearly: number | null; // dollars, null = monthly billing only
  /** What the plan card shows, on Pricing, in Billing and on the founding page. */
  card: PlanCard;
  /** The card as one flat list, for the checkout catalogue. */
  features: string[];
  /** Shown as a badge on the plan card. */
  badge?: string;
  /** Feature rows in the compare table this plan includes. */
  team: boolean;
  /** No longer sold to new customers; kept so existing subscribers keep their plan. */
  retired?: boolean;
};

/** A plan card: an optional bold first line, one summary line, then what it adds to the plan below it. */
export type PlanCard = { lead?: string; summary: string[]; inherits?: string; items: string[] };
export type CardRow = { text: string; kind: "item" | "plus" };
/** The card's rows in display order. "plus" rows are a label ("Everything in Free, plus:"), not a feature. */
export function cardRows(c: PlanCard): CardRow[] {
  return [
    ...(c.summary.length ? [{ text: c.summary.join(" · "), kind: "item" as const }] : []),
    ...(c.inherits ? [{ text: `Everything in ${c.inherits}, plus:`, kind: "plus" as const }] : []),
    ...c.items.map((text) => ({ text, kind: "item" as const })),
  ];
}
const flat = (c: PlanCard) => [...(c.lead ? [c.lead] : []), ...cardRows(c).map((r) => (r.kind === "plus" ? r.text.replace(/, plus:$/, "") : r.text))];
const plan = (p: Omit<PlanConfig, "features">): PlanConfig => ({ ...p, features: flat(p.card) });

/** Hours within which priority support replies. */
export const PRIORITY_REPLY_HOURS = 6;

const L = PLAN_LIMITS;
const seatWord = (n: number) => `${n} seat${n === 1 ? "" : "s"}`;
const gb = (l: PlanLimits) => `${l.storageGb} GB storage`;

/** The Free plan's card. Free is not a subscription, so it sits outside PLANS. */
export const FREE_CARD: PlanCard = {
  summary: [seatWord(FREE.seats), `${FREE.exports} exports in total (first without a watermark, then ${FREE.exports - (FREE.cleanExports ?? 0)} watermarked)`, gb(FREE)],
  items: [
    "MP4 and GIF, all 5 aspect ratios plus custom",
    "Google Fonts, logo, color and font brand settings, templates, duplicate, save as template",
    `${FREE.linkDrafts} AI draft from a product link`,
    "Your Aimanté page",
  ],
};
const LINK_DRAFTS = "AI product-link creation: review facts and photos, choose from 3 drafts";
const kitsLine = (l: PlanLimits) => (l.namedKits == null ? `Unlimited named brand kits${l.sharedKits ? ", shared" : ""}` : `${l.namedKits} named brand kit${l.namedKits === 1 ? "" : "s"} with text style and voice`);

export const PLANS: PlanConfig[] = [
  plan({
    id: "starter",
    name: "Starter",
    tagline: "For trying video ads on a few products.",
    seats: L.starter.seats,
    monthlyExports: L.starter.exports,
    sharedExports: false,
    monthly: 19,
    yearly: 190,
    team: false,
    card: {
      summary: [seatWord(L.starter.seats), `${L.starter.exports} exports a month`, gb(L.starter), "no watermark"],
      inherits: "Free",
      items: [
        `AI headlines and product-link drafts (up to ${L.starter.linkDrafts} a month), creative brief`,
        kitsLine(L.starter),
        "Aimanté full page with unlimited reels, plus Aimanté insights",
      ],
    },
  }),
  plan({
    id: "simple",
    name: "Simple",
    tagline: "For businesses making a few ads each month.",
    seats: L.simple.seats,
    monthlyExports: L.simple.exports,
    sharedExports: false,
    monthly: 35,
    yearly: 350,
    team: false,
    retired: true,
    card: { summary: [], items: ["1 seat", `${L.simple.exports} exports a month`, "Vertical 9:16, Portrait 4:5, Square 1:1, Wide 5:4, Landscape 16:9 and custom", "MP4 and GIF", "Every Google Font", "Brand kit: logo, colors, fonts", LINK_DRAFTS, "AI headline and subline suggestions", "Duplicate with new photos", "Save as template", "No watermark", "Need more? Packs of 5, 10 or 20 extra exports"] },
  }),
  plan({
    id: "business",
    name: "Business",
    tagline: "For businesses running ads every week.",
    seats: L.business.seats,
    monthlyExports: L.business.exports,
    sharedExports: false,
    monthly: 49,
    yearly: 490,
    team: false,
    retired: true,
    card: { summary: [], items: ["Everything in Starter", `${L.business.exports} exports a month`, "Named brand kits with text style and voice", LINK_DRAFTS, "AI headline and subline suggestions", "HTML5 export", "Aimanté insights"] },
  }),
  plan({
    id: "team",
    name: "Team",
    tagline: "For teams working across shared ads and brands.",
    seats: L.team.seats,
    monthlyExports: L.team.exports,
    sharedExports: true,
    monthly: 129,
    yearly: 1290,
    team: true,
    badge: "Best for brands running ads",
    card: {
      lead: "Publish to Shopify, Klaviyo and Meta Ads, and see your results in one place.",
      summary: [`${L.team.seats} seats (you + ${L.team.seats - 1} teammates), extra seats $${SEAT_ADDON.monthly.price}/month each`, `${L.team.exports} shared exports a month`, gb(L.team)],
      inherits: "Starter",
      items: [
        "Shopify, Klaviyo and Meta Ads connections: send reels to product pages and email libraries, publish paused Meta ads and manage spend",
        "Unified Results and Meta ad reporting",
        "HTML5 export for display ads",
        "Unlimited named brand kits, shared brand kits and shared templates",
        `Priority support (reply within ${PRIORITY_REPLY_HOURS} hours)`,
      ],
    },
  }),
];

/** Add-ons listed under the plan cards on Pricing. */
export const ADDONS: { title: string; text: string }[] = [
  { title: "Export packs", text: `${EXPORT_PACKS.map((e) => `${e.exports} for $${e.price}`).join(", ")}. Paid plans. Never expire.` },
  { title: "Extra storage", text: `+${STORAGE_ADDON.gb} GB for $${STORAGE_ADDON.price}/month.` },
  { title: "Extra Team seats", text: `$${SEAT_ADDON.monthly.price}/month each.` },
  { title: "Registered nonprofits", text: "10% off." },
];

/** Each plan price: the value stored in workspace_billing.plan, its family and its interval. */
export const PRICE_PLANS: Record<string, { plan: string; tier: PlanId; interval: "month" | "year" }> = Object.fromEntries(
  PLANS.flatMap((p) => [
    [`${p.id}_monthly`, { plan: p.id, tier: p.id, interval: "month" as const }],
    ...(p.yearly != null ? [[`${p.id}_yearly`, { plan: `${p.id}_yearly`, tier: p.id, interval: "year" as const }] as const] : []),
  ]),
);

/** Customer-visible Stripe catalogue copy, derived from the same plan rows shown on /pricing. */
export function checkoutProductCopy(p: PlanConfig) {
  return {
    name: `Gravity Pants ${p.name}`,
    description: p.features.join(", "),
  };
}

/** Plans offered to new customers (Simple is retired; existing Simple subscribers are grandfathered). */
export const SALE_PLANS: PlanConfig[] = PLANS.filter((p) => !p.retired);

export const planById = (id: PlanId) => PLANS.find((p) => p.id === id)!;

/** Search and share description for /pricing. */
export const PRICING_DESCRIPTION = `Free, ${SALE_PLANS.map((p) => `${p.name} from $${p.monthly} a month`).join(" and ")}. Shopify, Klaviyo and Meta Ads publishing with Results on Team. No card needed to start.`;

/** Structured-data offers for /pricing: Free, then one offer per plan on sale and billing period. */
export function pricingOffers(url: string) {
  const offer = (name: string, price: number, unitCode: "MON" | "ANN") => ({ "@type": "Offer", name, price: String(price), priceCurrency: "USD", url, priceSpecification: { "@type": "UnitPriceSpecification", price: String(price), priceCurrency: "USD", unitCode } });
  return [
    { "@type": "Offer", name: `${TRIAL.name} plan`, price: "0", priceCurrency: "USD", url },
    ...SALE_PLANS.flatMap((p) => [offer(`${p.name} plan, monthly`, p.monthly, "MON"), ...(p.yearly != null ? [offer(`${p.name} plan, yearly`, p.yearly, "ANN")] : [])]),
  ];
}

/** Seat add-on and coupon amounts as shown to customers. */
export const seatLine = SEAT_LINE;

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Cost of one reel at the plan's monthly price, e.g. "$3.50". */
export const perReel = (p: PlanConfig) => `$${(p.monthly / p.monthlyExports).toFixed(2)}`;

/** Price text for a plan card in the chosen billing mode. Yearly shows the per-month equivalent. */
export function priceFor(p: PlanConfig, billing: Billing) {
  if (billing === "yearly" && p.yearly != null) {
    const perMonth = Math.round(p.yearly / 12);
    return { price: usd(perMonth), per: "/mo", note: `billed ${usd(p.yearly)} yearly` };
  }
  const note = billing === "yearly" ? "Monthly billing only" : p.seats > 1 ? `Billed monthly · ${p.seats} seats` : "Billed monthly";
  return { price: usd(p.monthly), per: "/mo", note };
}

export function signupHref(p: PlanConfig, billing: Billing) {
  const b = p.yearly == null ? "monthly" : billing;
  return `/signup?plan=${p.id}&billing=${b}`;
}

type Cell = string | boolean;
export type CompareRow = { label: string; href?: string; cells: Cell[] }; // free, then each plan in SALE_PLANS order
export type CompareGroup = { group: string; rows: CompareRow[] };

const priceCell = (p: PlanConfig) => (p.yearly ? `${usd(p.monthly)} / month|or ${usd(p.yearly)} / year` : `${usd(p.monthly)} / month`);
const all = (v: Cell) => [v, ...SALE_PLANS.map(() => v)];
const byPlan = (free: Cell, f: (p: PlanConfig) => Cell) => [free, ...SALE_PLANS.map(f)];

export const COMPARE: CompareGroup[] = [
  {
    group: "Plan",
    rows: [
      { label: "Price", cells: byPlan("Free, no card", priceCell) },
      { label: "Cost per reel", cells: byPlan("—", perReel) },
      { label: "Seats", cells: byPlan("1", (p) => (p.team ? `${p.seats}, extra $${SEAT_ADDON.monthly.price}/month each` : String(p.seats))) },
      { label: "Exports a month", cells: byPlan(`${TRIAL.exports} in total`, (p) => (p.sharedExports ? `${p.monthlyExports}, shared` : String(p.monthlyExports))) },
      { label: "Watermark", cells: byPlan("After first export", () => "No") },
      { label: "Export packs", cells: byPlan(false, () => true) },
      { label: "Storage", cells: byPlan(`${FREE.storageGb} GB`, (p) => `${PLAN_LIMITS[p.id].storageGb} GB`) },
      { label: `Extra storage, +${STORAGE_ADDON.gb} GB for $${STORAGE_ADDON.price}/month`, cells: byPlan(false, () => true) },
      { label: "Aimanté brand page", href: "https://aimante.co/join", cells: byPlan("Your page", (p) => (PLAN_LIMITS[p.id].insights ? "Full page, unlimited reels|plus Aimanté insights" : "Full page, unlimited reels")) },
    ],
  },
  {
    group: "Create & export",
    rows: [
      ...["9:16, 4:5, 1:1, 5:4, 16:9 and custom", "MP4", "GIF", "Every Google Font"].map((label) => ({ label, cells: all(true) })),
      { label: "AI headline and subline suggestions", cells: byPlan(false, () => true) },
      { label: "AI drafts from a product link", cells: byPlan(`${FREE.linkDrafts} in total`, (p) => { const n = PLAN_LIMITS[p.id].linkDrafts; return n == null ? "Unlimited" : `${n} a month`; }) },
      { label: "HTML5", cells: byPlan(false, (p) => HTML5_TIERS.includes(p.id)) },
    ],
  },
  {
    group: "Brand & reuse",
    rows: [
      { label: "Logo, colors and fonts", cells: all(true) },
      { label: "Creative brief for AI suggestions", cells: byPlan(false, () => true) },
      { label: "Named brand kits with text style and voice", cells: byPlan(false, (p) => { const n = PLAN_LIMITS[p.id].namedKits; return n == null ? "Unlimited" : String(n); }) },
      ...["Duplicate with new photos", "Save as template"].map((label) => ({ label, cells: all(true) })),
    ],
  },
  {
    group: "Team",
    rows: [
      ...["Shared brand kits", "Shared templates"].map((label) => ({ label, cells: byPlan(false, (p) => p.team) })),
      { label: "Priority support", cells: byPlan(false, (p) => (PLAN_LIMITS[p.id].prioritySupport ? `Reply within ${PRIORITY_REPLY_HOURS} hours` : false)) },
    ],
  },
  {
    group: "Channels & publishing",
    rows: ["Connect Shopify, Klaviyo & Meta Ads", "Send reels to product pages and email libraries", "Publish paused Meta ads and manage spend", "Unified Results & Meta ad reporting"].map((label) => ({ label, cells: byPlan(false, (p) => p.team) })),
  },
];

const teamPlan = planById("team");

export const FAQ: { q: string; a: string; href?: "/referrals" }[] = [
  { q: "Which plan includes Shopify, Klaviyo and Meta Ads?", a: "Connections, direct channel sending and unified Results reporting are exclusive to Team. Starter can still download MP4s and GIFs to use wherever you like, and includes Aimanté insights." },
  { q: "Do you charge extra to run Meta ads?", a: "Meta Ads publishing is included in Team. Bring your own Meta ad account; Meta bills your advertising budget directly. Gravity Pants does not add an ad-spend markup or commission." },
  { q: "How do I send a reel to Shopify?", a: "On Team, connect your store in Channels, open the reel from Reels and choose Send to Shopify. Choose an exported video or GIF and pick the products once. You can also send selected reels together from Reels." },
  { q: "Can I use my reels in Klaviyo email?", a: "Yes, on Team. Connect Klaviyo in Channels using your own private key with Images access. Export a GIF, open the reel and choose Send to Klaviyo to add it to your image library. This does not send an email or start a flow." },
  { q: "Can a Meta ad go live by mistake?", a: "New ads start paused. Review the video, copy, audience and budget before creating them; only the workspace owner can explicitly choose Go live. Set a maximum daily budget in Channels. Meta reviews ads on its own schedule." },
  { q: "Can I create a reel from a product link?", a: `Yes. In New reel, choose Start from a template or a product link, pick your size and brand kit and paste a product-page link. Gravity Pants reads the name, price when available, photos and page details. Review What we understood: keep or remove facts and photos, edit what makes the product different and add a must-say line. Then generate three stories, each with a different template matched to its slide count and your selected brand kit. Choose one to open in the editor. The drafts use facts checked against the page, with checks for clichés and unsupported claims; review the result before exporting. Some websites block page reading, so you can use your own photos instead. Free includes ${FREE.linkDrafts} product-link draft in total, Starter ${L.starter.linkDrafts} a month and Team has no limit.` },
  { q: "Can I try it before paying?", a: "Yes. Every account starts on the Free plan, with no time limit and no card. Your first export has no watermark, and you get 5 more exports with a small Gravity Pants mark. Your reels and brand settings stay saved, and a reel on Aimanté stays live." },
  { q: "What is the difference between brand settings and brand kits?", a: `Every plan saves your logo, colors and fonts. Paid plans add a creative brief that AI suggestions read. Starter includes ${L.starter.namedKits} named brand kit with its own text style, allowed colors, default positions, motion and voice; Team has unlimited kits and shares them with teammates.` },
  { q: `What if I need more than ${L.starter.exports} exports on Starter?`, a: `For a busy month, buy a pack from Account → Billing: 5 exports for $25, 10 for $45 or 20 for $80. Packs never expire and are available on every paid plan. If you regularly need many more, Team is the better deal: ${L.team.exports} shared exports a month for $${teamPlan.monthly}, about ${perReel(teamPlan)} a reel.` },
  { q: "What if I run out of storage?", a: `Free includes ${FREE.storageGb} GB, Starter ${L.starter.storageGb} GB and Team ${L.team.storageGb} GB for your photos and exports. We email you at 80%. You can free up space from Account → Billing → Free up space, which lists your largest files and keeps anything still used by an ad or a published reel. Or, on any paid plan, add ${STORAGE_ADDON.gb} GB for $${STORAGE_ADDON.price} a month and remove it anytime. Uploads keep working either way.` },
  { q: "How does the referral program work?", a: `${REFERRAL_NOTE} Your link, your credits and the friends who joined are all in Account → Billing. The reward lands when your friend's first export finishes — signing up alone doesn't trigger it.`, href: "/referrals" },
  { q: "What kind of photos work best?", a: "Clear product photos with some space around the product work best. Phone photos are fine: three to five of them make a good reel." },
  { q: "Which formats can I export?", a: "Choose Vertical 9:16 for Reels, Stories and TikTok; Portrait 4:5, recommended for Instagram, Facebook and LinkedIn feeds; Square 1:1 for square posts; Wide 5:4 for websites, Facebook and LinkedIn feeds; or Landscape 16:9 for banners and YouTube. Custom sizes are available too. Each selected shape exports as MP4, GIF or both. HTML5 is on Team." },
  { q: "Can the AI write my headlines?", a: "Yes, on every paid plan. In the editor, click Suggest headline or Suggest subline under the text box and pick one of three short options written from your photo and brand, using your brand voice and creative brief when you have them. Add a direction like holiday or playful, or ask for more options. Nothing changes until you click one, and it never makes up prices, discounts or facts. AI suggestions are not part of the Free plan." },
  { q: "Can I cancel anytime?", a: "Yes. Cancel from Account → Billing in the app whenever you like. You keep full access until the end of the period you've already paid for, and we don't charge you again." },
  { q: "Do I own the reels I make?", a: "Yes. Every reel you export is yours to use wherever you like, forever — including reels made on the Free plan. We never claim any rights over your photos or your finished videos." },
  { q: "Do you offer discounts?", a: "Yes. Registered nonprofits get 10% off any plan: write to help@gravitypants.com with proof of status. Yearly billing also gives you 2 months free on every plan." },
];
