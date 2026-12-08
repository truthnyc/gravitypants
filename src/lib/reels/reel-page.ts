// Pure helpers for the reel page (client-safe, tested).
export const RATIOS = ["1:1", "4:5", "5:4", "9:16"] as const;
export type Ratio = (typeof RATIOS)[number] | "16:9" | "other";

/** Reads size and shape from an export file name like `Spring_1080x1350.mp4`. */
export function fileInfo(name: string): { width: number | null; height: number | null; ratio: Ratio; kind: string } {
  const m = name.match(/_(\d{2,5})x(\d{2,5})\.(\w+)$/i);
  const kind = (name.split(".").pop() ?? "").toLowerCase();
  if (!m) return { width: null, height: null, ratio: "other", kind };
  const w = Number(m[1]), h = Number(m[2]), r = w / h;
  const near = (x: number) => Math.abs(r - x) < 0.02;
  const ratio: Ratio = near(1) ? "1:1" : near(4 / 5) ? "4:5" : near(5 / 4) ? "5:4" : near(9 / 16) ? "9:16" : near(16 / 9) ? "16:9" : "other";
  return { width: w, height: h, ratio, kind };
}

/** Download menu choices: only the four main shapes that exist as MP4s in the newest export that has each. Files are newest first. */
export function downloadChoices(files: { path: string; name: string }[]): { ratio: (typeof RATIOS)[number]; path: string; name: string }[] {
  const out = new Map<string, { path: string; name: string }>();
  for (const f of files) {
    const i = fileInfo(f.name);
    if (i.kind === "mp4" && (RATIOS as readonly string[]).includes(i.ratio) && !out.has(i.ratio)) out.set(i.ratio, f);
  }
  return RATIOS.filter((r) => out.has(r)).map((r) => ({ ratio: r, ...out.get(r)! }));
}

/** Previous/next ids around `id` in the list order; null at either end or when the reel isn't in the list. */
export function neighbours(ids: string[], id: string): { prev: string | null; next: string | null; index: number } {
  const i = ids.indexOf(id);
  if (i < 0) return { prev: null, next: null, index: -1 };
  return { prev: ids[i - 1] ?? null, next: ids[i + 1] ?? null, index: i };
}

export const TABS = [
  { id: "overview", label: "Overview" }, { id: "exports", label: "Exports" },
  { id: "channels", label: "Channels" }, { id: "meta", label: "Meta ads" }, { id: "results", label: "Results" },
] as const;
export type TabId = (typeof TABS)[number]["id"];
/** Old "edit" links (removed tab) and unknown values open Overview. */
export const tabOr = (t: string | null | undefined): TabId => (TABS.find((x) => x.id === t)?.id ?? "overview");

export const bytes = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`;
