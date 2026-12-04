/** Directory filter controls: the panel apply button and the one page-level Browse all / Clear filters link. */
export type FilterState = { picks: number; q: string; all: boolean };

export const reelCount = (n: number) => `${n} ${n === 1 ? "reel" : "reels"}`;
/** Panel apply button: live count, or "No matches" when nothing fits. */
export const applyLabel = (total: number) => (total === 0 ? "No matches" : `Show ${reelCount(total)}`);
/** Anything narrowing or widening the page means the link offers to clear it; otherwise it offers every reel. */
export const pageAction = (s: FilterState): "browse" | "clear" => (s.picks > 0 || s.q.trim() !== "" || s.all ? "clear" : "browse");
/** URL changes for each action. Browse all reveals every reel; Clear filters returns to the default page. */
export const browseAllSearch = { all: 1 as const, page: undefined };
export const clearFiltersSearch = {
  q: undefined, category: undefined, brand: undefined, mood: undefined,
  occasion: undefined, season: undefined, setting: undefined, all: undefined, page: undefined,
};
/** Picking a filter while every reel shows narrows the results, so Browse all is dropped. */
export const keepAllAfterPick = (all: boolean, picks: number) => all && picks === 0;
