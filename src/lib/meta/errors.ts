// Plain-language explanations for common Meta Marketing API failures (client-safe, tested).
export type MetaErrorInfo = { code?: number; error_subcode?: number; message?: string; error_user_title?: string; error_user_msg?: string; type?: string };

export const RECONNECT_CODE = 190;

/** Meta's own wording and codes, kept apart so screens can tuck it under "Details". */
export function metaErrorDetails(e: MetaErrorInfo): string | null {
  const code = e.code != null ? `code ${e.code}${e.error_subcode != null ? `/${e.error_subcode}` : ""}` : null;
  return [e.message?.trim(), code].filter(Boolean).join(" · ") || null;
}

export function friendlyMetaError(e: MetaErrorInfo): { title: string; message: string; reconnect: boolean; details: string | null } {
  return { ...explain(e), details: metaErrorDetails(e) };
}

function explain(e: MetaErrorInfo): { title: string; message: string; reconnect: boolean } {
  const msg = `${e.message ?? ""} ${e.error_user_msg ?? ""}`.toLowerCase();
  if (e.code === RECONNECT_CODE) return { title: "Meta access expired", message: "Reconnect Meta on Channels to keep managing your ads.", reconnect: true };
  if ([4, 17, 32, 613, 80000, 80004].includes(e.code ?? -1) || msg.includes("too many calls") || msg.includes("rate limit")) {
    return { title: "Meta is busy", message: "Meta is busy, try again in a few minutes.", reconnect: false };
  }
  if ([10, 200, 294].includes(e.code ?? -1) || msg.includes("permission")) {
    return { title: "Missing permission", message: "Gravity Pants doesn't have permission to do this in Meta. Reconnect Meta and allow ad management, or ask an admin of the ad account.", reconnect: false };
  }
  if (msg.includes("disabled") || msg.includes("account is not active") || e.error_subcode === 1487084) {
    return { title: "Ad account disabled", message: "Meta has disabled this ad account. Check Account quality in Meta Business Suite.", reconnect: false };
  }
  if (msg.includes("budget") && (msg.includes("minimum") || msg.includes("too low") || msg.includes("at least"))) {
    return { title: "Budget below Meta's minimum", message: e.error_user_msg || "The budget is below the minimum Meta allows for this ad account. Try a higher amount.", reconnect: false };
  }
  return { title: e.error_user_title || "Meta didn't accept this change", message: e.error_user_msg || "Meta couldn't make this change. Try again in a moment, or check the item in Meta Ads Manager.", reconnect: false };
}
