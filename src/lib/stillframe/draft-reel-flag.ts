/** One switch for "Draft this reel". While false, only verified Gravity Pants staff can see or call it. */
export const DRAFT_REEL_FOR_CUSTOMERS = false;

/** Shared rule for the editor and the server: customers only when the flag is on; staff always. */
export function canUseDraftReel(isStaff: boolean, enabledForCustomers = DRAFT_REEL_FOR_CUSTOMERS) {
  return isStaff || enabledForCustomers;
}
