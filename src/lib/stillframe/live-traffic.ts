/** "Right now" means a page view in the last 5 minutes. */
export const LIVE_WINDOW_MIN = 5;

export type LiveRow = { visitor_id: string; path: string; referrer: string | null; utm_source: string | null; device: string | null; created_at: string; country?: string | null; city?: string | null; host?: string | null };
type Count = { name: string; count: number };

/** Counts each visitor once, using their most recent page view. */
export function summarizeLive(rows: LiveRow[], now: number) {
  const since = now - LIVE_WINDOW_MIN * 60000;
  const latest = new Map<string, LiveRow>();
  for (const r of rows) {
    const t = Date.parse(r.created_at);
    if (!(t >= since)) continue;
    const prev = latest.get(r.visitor_id);
    if (!prev || Date.parse(prev.created_at) < t) latest.set(r.visitor_id, r);
  }
  const tally = (key: (r: LiveRow) => string): Count[] => {
    const m = new Map<string, number>();
    for (const r of latest.values()) { const k = key(r); m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)).slice(0, 10);
  };
  return {
    now: latest.size,
    pages: tally((r) => r.path.split(/[?#]/)[0] || "/"),
    sources: tally((r) => r.utm_source || r.referrer || "Direct"),
    devices: tally((r) => r.device || "unknown"),
    countries: tally((r) => countryName(r.country)),
    cities: tally((r) => r.city ? `${r.city}, ${countryName(r.country)}` : "Unknown"),
  };
}

const names = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
export function countryName(code: string | null | undefined): string {
  if (!code || !/^[A-Z]{2}$/.test(code)) return "Unknown";
  try { return names?.of(code) ?? code; } catch { return code; }
}
/** Aimanté pages: served on aimante.co, or the internal /aimante, /directory, /stage, /b/ paths. */
export const isAimante = (r: Pick<LiveRow, "path"> & { host?: string | null }) =>
  (r.host ?? "").includes("aimante") || /^\/(aimante|directory|stage|b)(\/|$)/.test(r.path);
