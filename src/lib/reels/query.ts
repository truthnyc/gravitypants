// Pure rules for the Reels library: URL search shape, filters and keyset paging. Shared by the page, the server list and tests.
import { z } from "zod";
import { fallback } from "@tanstack/zod-adapter";

export const PAGE_SIZE = 40;
export const STATUS_OPTIONS = [
  { id: "draft", label: "Draft" },
  { id: "exported", label: "Exported" },
  { id: "aimante", label: "On Aimanté" },
  { id: "meta", label: "In a Meta ad" },
] as const;
export const FORMAT_OPTIONS = ["1:1", "4:5", "9:16", "5:4"] as const;
export const CHANNEL_OPTIONS = [
  { id: "shopify", label: "Shopify" },
  { id: "klaviyo", label: "Klaviyo" },
  { id: "meta", label: "Meta" },
  { id: "google_ads", label: "Google Ads" },
] as const;
export const DATE_OPTIONS = [
  { id: "month", label: "This month" },
  { id: "90d", label: "Last 90 days" },
  { id: "custom", label: "Custom" },
] as const;
export const SORT_OPTIONS = [
  { id: "newest", label: "Newest", column: "created_at" },
  { id: "edited", label: "Recently edited", column: "updated_at" },
  { id: "views", label: "Most viewed (7 days)", column: "views_7d" },
  { id: "roas", label: "Best ROAS (28 days)", column: "roas_28d" },
] as const;
export type SortId = (typeof SORT_OPTIONS)[number]["id"];

const list = fallback(z.string(), "").default("");
export const reelsSearchSchema = z.object({
  tab: fallback(z.string(), "all").default("all"),
  q: list, status: list, format: list, channel: list, tags: list,
  date: list, from: list, to: list,
  sort: fallback(z.string(), "newest").default("newest"),
  view: list, collection: list, source: list,
  archived: fallback(z.string(), "").default(""),
  welcome: z.coerce.string().optional(), template: z.coerce.string().optional(),
  plan: z.coerce.string().optional(), billing: z.coerce.string().optional(),
});
export type ReelsSearch = z.infer<typeof reelsSearchSchema>;

export const splitList = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
export const joinList = (a: string[]) => [...new Set(a)].join(",");
export const toggleIn = (s: string, v: string) => { const a = splitList(s); return joinList(a.includes(v) ? a.filter((x) => x !== v) : [...a, v]); };

export type ReelFilters = {
  q: string; status: string[]; format: string[]; channel: string[]; tags: string[];
  since: string | null; until: string | null; sort: SortId; archived: boolean; collection: string | null;
};

/** Turns URL search into validated filters; unknown values are dropped, so a bad link never errors. */
export function filtersFrom(s: Pick<ReelsSearch, "q" | "status" | "format" | "channel" | "tags" | "date" | "from" | "to" | "sort" | "archived" | "collection">, now = new Date()): ReelFilters {
  const keep = (v: string, ok: readonly string[]) => splitList(v).filter((x) => ok.includes(x));
  let since: string | null = null; let until: string | null = null;
  if (s.date === "month") since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  else if (s.date === "90d") since = new Date(now.getTime() - 90 * 86_400_000).toISOString();
  else if (s.date === "custom") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(s.from)) since = `${s.from}T00:00:00.000Z`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s.to)) until = `${s.to}T23:59:59.999Z`;
  }
  const sort = (SORT_OPTIONS.find((o) => o.id === s.sort)?.id ?? "newest") as SortId;
  return {
    q: s.q.trim().slice(0, 100).toLowerCase(),
    status: keep(s.status, STATUS_OPTIONS.map((o) => o.id)),
    format: keep(s.format, FORMAT_OPTIONS),
    channel: keep(s.channel, CHANNEL_OPTIONS.map((o) => o.id)),
    tags: splitList(s.tags).map((t) => t.toLowerCase().slice(0, 40)).slice(0, 10),
    since, until, sort, archived: s.archived === "1",
    collection: /^[0-9a-f-]{36}$/.test(s.collection) ? s.collection : null,
  };
}

export type Cursor = { v: string | number | null; id: string };
export const encodeCursor = (c: Cursor) => btoa(JSON.stringify(c));
export function decodeCursor(s: string | null | undefined): Cursor | null {
  if (!s) return null;
  try {
    const c = JSON.parse(atob(s)) as Cursor;
    if (typeof c.id !== "string" || !/^[0-9a-f-]{36}$/.test(c.id)) return null;
    if (c.v !== null && typeof c.v !== "string" && typeof c.v !== "number") return null;
    return c;
  } catch { return null; }
}

const lit = (v: string | number) => (typeof v === "number" ? String(v) : `"${String(v).replace(/["\\]/g, "")}"`);
/** PostgREST `or` filter for the rows after a cursor, sorted by column DESC NULLS LAST then id DESC. */
export function afterCursor(column: string, c: Cursor): string {
  if (c.v === null) return `and(${column}.is.null,id.lt.${c.id})`;
  return `${column}.lt.${lit(c.v)},and(${column}.eq.${lit(c.v)},id.lt.${c.id}),${column}.is.null`;
}

/** In-memory twin of the server ordering + cursor rule, used by tests to prove pages never overlap or skip. */
export function pageAfter<T extends { id: string } & Record<string, unknown>>(rows: T[], column: string, cursor: Cursor | null, size = PAGE_SIZE): T[] {
  const val = (r: T) => (r[column] ?? null) as string | number | null;
  const cmp = (a: T, b: T) => {
    const x = val(a), y = val(b);
    if (x !== y) { if (x === null) return 1; if (y === null) return -1; return x < y ? 1 : -1; }
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  };
  const sorted = [...rows].sort(cmp);
  const start = cursor ? sorted.findIndex((r) => { const x = val(r); const v = cursor.v;
    if (v === null) return x === null && r.id < cursor.id;
    if (x === null) return true;
    return x < v || (x === v && r.id < cursor.id); }) : 0;
  return start < 0 ? [] : sorted.slice(start, start + size);
}

export const formatSeconds = (s: number) => `${Math.round(s)}s`;
export const approxTotal = (n: number | null) => n == null ? "" : n < 50 ? `${n} reel${n === 1 ? "" : "s"}` : `About ${n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 100) * 100} reels`;
