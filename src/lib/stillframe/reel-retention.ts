/** Pure helpers for keeping published reels when a workspace is deleted. */

/** Reels in these states survive every workspace deletion path. */
export function keepsReel(r: { status: string; in_showcase: boolean | null }): boolean {
  return r.status === "live" || r.status === "in_review" || r.in_showcase === true;
}

/** Every storage path under `<ws>/` mentioned anywhere in a value (JSON included, e.g. per-size photos). */
export function pathsUnder(value: unknown, ws: string): string[] {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? null);
  const esc = ws.replace(/[-]/g, "\\-");
  const found = text.match(new RegExp(`${esc}/[A-Za-z0-9._\\-/%]+`, "g")) ?? [];
  return [...new Set(found.map((p) => p.replace(/[/.]+$/, "")))];
}

/** Same value with every `<ws>/` path moved to `<to>/`, keeping its shape. */
export function movePaths<T>(value: T, ws: string, to: string): T {
  if (value == null) return value;
  if (typeof value === "string") return value.split(`${ws}/`).join(`${to}/`) as T;
  return JSON.parse(JSON.stringify(value).split(`${ws}/`).join(`${to}/`)) as T;
}
