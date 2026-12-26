// Wording and counts for the Channels list, kept apart from the screen so they can be tested.
export type ChannelCheck = { pending: boolean; failed: boolean; connected: boolean };

/** Null while any channel is still being checked, so the page never shows a number that is about to change. */
export function connectedSummary(checks: readonly ChannelCheck[]): string | null {
  if (checks.some((c) => c.pending)) return null;
  const failed = checks.filter((c) => c.failed).length;
  const on = checks.filter((c) => !c.failed && c.connected).length;
  return `${on} of ${checks.length} connected${failed ? ` · ${failed} couldn't be checked` : ""}`;
}

/** One page-level notice naming every channel whose sign-in has to be renewed. */
export function renewalNotice(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  if (names.length === 1) return `${names[0]} needs you to sign in again. Use Reconnect below.`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]} need you to sign in again. Use Reconnect on each below.`;
}

/** An empty limit is not "unlimited": new ads are refused until the owner sets one (see budgetProblem). */
export function metaBudgetLimit(cap: number | null, currency: string | null | undefined): string {
  if (cap == null) return "No daily budget limit set. New ads can't be published until the account owner sets one.";
  return `${new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD", maximumFractionDigits: 2 }).format(cap)}/day`;
}

export function metaDetail(adAccountName: string | null | undefined, instagramName: string | null | undefined): string {
  return [adAccountName ?? "No ad account chosen", instagramName ? `@${instagramName.replace(/^@/, "")}` : "Instagram not selected"].join(" · ");
}

export function googleAdsDetail(selected: { id: string; name: string | null } | null, formatId: (id: string) => string): string {
  return selected ? `${selected.name ?? "Unnamed"} (${formatId(selected.id)})` : "No ad account chosen";
}
