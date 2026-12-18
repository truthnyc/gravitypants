import { PLAN_LIMITS, STORAGE_ADDON, tierOf } from "./plans-config";

/** Storage allowance per plan family, read from the plan file. One place for the warning threshold. */
const GB = 1024 ** 3;
export const STORAGE_LIMITS: Record<string, number> = Object.fromEntries(Object.entries(PLAN_LIMITS).map(([tier, l]) => [tier, l.storageGb * GB]));
export const STORAGE_WARN_RATIO = 0.8;

export { STORAGE_ADDON };

/** "business_yearly" -> "business"; unknown or no plan -> free. Add-on units count only on paid plans. */
export function storageLimitFor(plan: string | null | undefined, addonUnits = 0): number {
  const tier = tierOf(plan);
  return PLAN_LIMITS[tier].storageGb * GB + (tier === "free" ? 0 : Math.max(0, Math.floor(addonUnits)) * STORAGE_ADDON.gb * GB);
}

/** Send when usage is at/over 80%, once, until usage drops back below 80%. */
export function storageAlertAction(used: number, limit: number, alreadyAlerted: boolean): "send" | "reset" | "none" {
  const over = used >= limit * STORAGE_WARN_RATIO;
  if (over) return alreadyAlerted ? "none" : "send";
  return alreadyAlerted ? "reset" : "none";
}

export const formatGB = (bytes: number) => `${(bytes / GB).toFixed(bytes < 10 * GB ? 1 : 0)} GB`;
