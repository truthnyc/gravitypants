/** An unchosen page is only meaningful when the staff page picker is available. */
export function initialShareTarget(choices: readonly { id: string }[], currentBrandId: string | null, hasReel: boolean): string {
  if (currentBrandId && choices.some((brand) => brand.id === currentBrandId)) return currentBrandId;
  return choices.length === 0 || hasReel ? "" : "__none";
}

export function canFinishShare(input: {
  locked: boolean; busy: boolean; show: boolean; target: string;
  hasTargetBrand: boolean; name: string; category: string;
  alreadyShared: boolean; agreed: boolean; validName: boolean;
}): boolean {
  if (input.locked || input.busy) return false;
  if (!input.show) return true;
  return input.target !== "__none"
    && (input.hasTargetBrand || (!!input.name.trim() && !!input.category))
    && (input.alreadyShared || (input.agreed && input.validName));
}

/**
 * The top-bar button on Share. With the switch off it is Done; with a reel already shared and nothing
 * changed it is also Done; otherwise it saves and the person stays to see the new status.
 */
export function sharePrimary(input: { show: boolean; hasReel: boolean; alreadyShared: boolean; agreed: boolean; approved: boolean; changed: boolean }): { label: string; saves: boolean; leaves: boolean } {
  if (!input.show) return { label: "Done", saves: input.hasReel && input.changed, leaves: true };
  if (input.alreadyShared && !input.agreed) return input.changed ? { label: "Save changes", saves: true, leaves: false } : { label: "Done", saves: false, leaves: true };
  return { label: input.approved ? "Publish" : "Submit for review", saves: true, leaves: false };
}
