// Rules for the daily clean-up of finished export files (kept 30 days). Pure, so they can be tested.
export const EXPORT_KEEP_DAYS = 30;
const KEEP_MS = EXPORT_KEEP_DAYS * 24 * 60 * 60 * 1000;

/** Export folders are named with the time they were made, e.g. 2026-11-01T10-20-30-123Z. */
export function stampDate(stamp: string): Date | null {
  const d = new Date(stamp.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, "T$1:$2:$3.$4Z"));
  return isNaN(d.getTime()) ? null : d;
}

/** Only a folder whose name is a readable time more than 30 days before `nowMs` is expired. */
export function isExpiredExportFolder(stamp: string, nowMs: number): boolean {
  const d = stampDate(stamp);
  return d !== null && d.getTime() <= nowMs - KEEP_MS;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
