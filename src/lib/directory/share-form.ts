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