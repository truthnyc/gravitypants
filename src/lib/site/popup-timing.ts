/** When the Gravity Pants email popup may open. Aimanté keeps its own rule. */
export const POPUP_MIN_SECONDS = 30;
export const POPUP_DEPTH = 0.65;
/** Pages where someone is choosing a plan or signing up: never interrupted. */
export const POPUP_QUIET_PATHS = ["/pricing", "/signup"];

/** How far down the page the visitor is, 0 to 1; a page that does not scroll counts as 0. */
export function scrollDepth(scrollY: number, viewportHeight: number, pageHeight: number) {
  const distance = pageHeight - viewportHeight;
  return distance <= 0 ? 0 : Math.min(1, Math.max(0, scrollY / distance));
}

/**
 * Eligible desktop: when the pointer leaves the page, or 65% down after 30 seconds.
 * Phones, tablets and coarse pointers: never interrupt reading.
 */
export function popupDue(v: { path: string; finePointer: boolean; depth: number; seconds: number; leaving: boolean }) {
  if (POPUP_QUIET_PATHS.some((p) => v.path === p || v.path.startsWith(`${p}/`))) return false;
  if (!v.finePointer) return false;
  return v.leaving || (v.depth >= POPUP_DEPTH && v.seconds >= POPUP_MIN_SECONDS);
}
