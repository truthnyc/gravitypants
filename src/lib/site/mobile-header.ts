/** Translation only: the header always keeps its original space in the page. */
export function mobileHeaderHidden(v: { y: number; previousY: number; pageHeight: number; viewportHeight: number; hidden: boolean; mobile: boolean; pinned: boolean }) {
  if (!v.mobile || v.pinned || v.y <= 64 || v.pageHeight - v.viewportHeight - v.y <= 128) return false;
  if (Math.abs(v.y - v.previousY) < 8) return v.hidden;
  return v.y > v.previousY;
}