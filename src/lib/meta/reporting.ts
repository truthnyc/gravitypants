// Client-safe Meta reporting math: action parsing, usage throttling, totals and the campaign tree.

export type MetaAction = { action_type?: string; value?: string };

/** Purchases prefer 'purchase' and fall back to the pixel purchase event. */
export function actionValue(list: MetaAction[] | undefined, kind: "purchase" | "landing_page_view"): number {
  const find = (t: string) => list?.find((a) => a.action_type === t);
  const hit = kind === "purchase" ? find("purchase") ?? find("offsite_conversion.fb_pixel_purchase") : find("landing_page_view");
  const n = Number(hit?.value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** Highest percentage in Meta's x-business-use-case-usage header (0 when absent or unreadable). */
export function businessUsagePercent(header: string | null): number {
  if (!header) return 0;
  try {
    const parsed = JSON.parse(header) as Record<string, Array<Record<string, unknown>>>;
    let max = 0;
    for (const rows of Object.values(parsed)) {
      for (const r of rows ?? []) {
        for (const k of ["call_count", "total_cputime", "total_time"]) {
          const v = Number(r[k] ?? 0);
          if (Number.isFinite(v) && v > max) max = v;
        }
      }
    }
    return max;
  } catch {
    return 0;
  }
}
export const USAGE_LIMIT_PERCENT = 75;

export type InsightRow = {
  campaign_id: string | null; adset_id: string | null; ad_id: string; date: string;
  spend: number; impressions: number; reach: number; clicks: number; purchases: number; purchase_value: number;
};
export type Totals = { spend: number; impressions: number; reach: number; clicks: number; purchases: number; purchaseValue: number };
export type Metrics = Totals & { ctr: number | null; cpc: number | null; cpm: number | null; roas: number | null };

export const emptyTotals = (): Totals => ({ spend: 0, impressions: 0, reach: 0, clicks: 0, purchases: 0, purchaseValue: 0 });
export function addRow(t: Totals, r: InsightRow) {
  t.spend += Number(r.spend); t.impressions += Number(r.impressions); t.reach += Number(r.reach);
  t.clicks += Number(r.clicks); t.purchases += Number(r.purchases); t.purchaseValue += Number(r.purchase_value);
}
/** Ratios come from summed totals, never averaged per row. Reach is summed daily reach (approximate). */
export function withRatios(t: Totals): Metrics {
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    ...t, spend: round(t.spend), purchaseValue: round(t.purchaseValue),
    ctr: t.impressions > 0 ? (t.clicks / t.impressions) * 100 : null,
    cpc: t.clicks > 0 ? t.spend / t.clicks : null,
    cpm: t.impressions > 0 ? (t.spend / t.impressions) * 1000 : null,
    roas: t.spend > 0 ? t.purchaseValue / t.spend : null,
  };
}

export type MetaObjectLite = { level: string; meta_id: string; parent_meta_id: string | null; name: string | null; effective_status: string | null; daily_budget_cents?: number | null; lifetime_budget?: string | number | null };
export type ReelLink = { key: string; title: string; thumb: string | null };
export type TreeNode = { id: string; name: string; level: "campaign" | "adset" | "ad"; status: string | null; reel?: ReelLink | null; /** This node holds the budget (campaign budget on campaigns, otherwise the ad set). */ budgetHere?: boolean; metrics: Metrics; children: TreeNode[] };

export function buildTree(rows: InsightRow[], objects: MetaObjectLite[]): TreeNode[] {
  const obj = new Map(objects.map((o) => [`${o.level}:${o.meta_id}`, o]));
  const totals = new Map<string, Totals>();
  const add = (key: string, r: InsightRow) => { const t = totals.get(key) ?? emptyTotals(); addRow(t, r); totals.set(key, t); };
  const adParent = new Map<string, string>(); const setParent = new Map<string, string>();
  for (const r of rows) {
    const c = r.campaign_id ?? "unknown"; const s = r.adset_id ?? "unknown";
    add(`campaign:${c}`, r); add(`adset:${s}`, r); add(`ad:${r.ad_id}`, r);
    adParent.set(r.ad_id, s); setParent.set(s, c);
  }
  // Campaigns, ad sets and ads with no results in the range still appear with zeros.
  for (const o of objects) {
    if (o.level === "adset" && o.parent_meta_id && !setParent.has(o.meta_id)) setParent.set(o.meta_id, o.parent_meta_id);
    if (o.level === "ad" && o.parent_meta_id && !adParent.has(o.meta_id)) adParent.set(o.meta_id, o.parent_meta_id);
  }
  const node = (level: TreeNode["level"], id: string, children: TreeNode[]): TreeNode => {
    const o = obj.get(`${level}:${id}`);
    const campBudget = (cid: string | undefined) => { const c = cid ? obj.get(`campaign:${cid}`) : undefined; return Number(c?.daily_budget_cents ?? 0) > 0 || Number(c?.lifetime_budget ?? 0) > 0; };
    const budgetHere = level === "campaign" ? campBudget(id) : level === "adset" ? !campBudget(setParent.get(id)) : false;
    return { id, level, name: o?.name ?? (id === "unknown" ? "Unknown" : id), status: o?.effective_status ?? null, budgetHere, metrics: withRatios(totals.get(`${level}:${id}`) ?? emptyTotals()), children };
  };
  const campaigns = new Set<string>([...setParent.values(), ...objects.filter((o) => o.level === "campaign").map((o) => o.meta_id)]);
  const tree = [...campaigns].map((c) => node("campaign", c,
    [...setParent].filter(([, p]) => p === c).map(([s]) => node("adset", s,
      [...adParent].filter(([, p]) => p === s).map(([a]) => node("ad", a, []))))));
  return tree.sort((a, b) => b.metrics.spend - a.metrics.spend || a.name.localeCompare(b.name));
}

/** YYYY-MM-DD for "today" in an IANA time zone, minus `back` days. */
export function dayInZone(timeZone: string | null | undefined, back = 0, now = new Date()): string {
  const d = new Date(now.getTime() - back * 86_400_000);
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** Retry delay after a failed attempt; the third failure is final. */
export const MAX_META_JOB_ATTEMPTS = 3;
export const retryDelayMinutes = (attempts: number) => 5 * 2 ** Math.max(0, attempts - 1);

/** Results date ranges shared by the Organic and Meta ads tabs. */
export const RESULT_RANGES = [{ id: "7", label: "Last 7 days" }, { id: "28", label: "Last 28 days" }, { id: "90", label: "Last 90 days" }, { id: "custom", label: "Custom" }] as const;
const isDay = (s: string | undefined) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const back = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** Inclusive since/until for a range id ending on `today`; custom ranges are clamped to 400 days and never run past today. */
export function rangeDates(range: string, today: string, from?: string, to?: string): { since: string; until: string; range: string } {
  if (range === "custom" && isDay(from) && isDay(to)) {
    let [a, b] = from! <= to! ? [from!, to!] : [to!, from!];
    if (b > today) b = today;
    if (a > b) a = b;
    if (Date.parse(b) - Date.parse(a) > 399 * 86_400_000) a = back(b, 399);
    return { since: a, until: b, range };
  }
  const days = range === "28" ? 28 : range === "90" ? 90 : 7;
  return { since: back(today, days - 1), until: today, range: String(days) };
}

export type ActivityRow = { id: string; at: string; action: string; objectId: string | null; success: boolean };
/** Failed rows later followed by a success of the same action on the same item count as resolved. Rows are newest first. */
export function resolvedIds(rows: ActivityRow[]): Set<string> {
  const done = new Set<string>(); const out = new Set<string>();
  for (const r of rows) {
    const k = `${r.action}|${r.objectId ?? ""}`;
    if (r.success) done.add(k); else if (done.has(k)) out.add(r.id);
  }
  return out;
}
