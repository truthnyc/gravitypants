// Plain-language explanations for Google Ads API failures (client-safe, tested). Google's own wording is only ever `details`.
export type GoogleAdsErrorInfo = { status?: number; code?: string; message?: string };

export function friendlyGoogleAdsError(e: GoogleAdsErrorInfo): { title: string; message: string; reconnect: boolean; details: string | null } {
  const details = [e.message?.trim().slice(0, 500), e.code, e.status ? `HTTP ${e.status}` : null].filter(Boolean).join(" · ") || null;
  return { ...explain(e), details };
}

function explain(e: GoogleAdsErrorInfo): { title: string; message: string; reconnect: boolean } {
  const code = (e.code ?? "").toUpperCase();
  const msg = (e.message ?? "").toLowerCase();
  if (e.status === 401 || code === "INVALID_GRANT" || code === "UNAUTHENTICATED" || code.includes("OAUTH_TOKEN")) {
    return { title: "Google access expired", message: "Reconnect Google Ads on Channels to keep sending reels.", reconnect: true };
  }
  if (e.status === 429 || code.includes("RESOURCE_EXHAUSTED") || code.includes("QUOTA") || msg.includes("too many requests")) {
    return { title: "Google Ads is busy", message: "Google Ads is busy, try again in a few minutes.", reconnect: false };
  }
  if (code.includes("CUSTOMER_NOT_ENABLED") || code.includes("NOT_ADS_USER") || msg.includes("not yet enabled") || msg.includes("deactivated")) {
    return { title: "Ad account not active", message: "This Google Ads account isn't active. Finish setting it up in Google Ads, or choose another account on Channels.", reconnect: false };
  }
  if (e.status === 403 || code.includes("PERMISSION") || code.includes("USER_PERMISSION_DENIED") || code.includes("ACCESS_NOT_PERMITTED")) {
    return { title: "Missing permission", message: "Your Google sign-in can't add videos to this ad account. Ask an admin of the account for Standard access, or choose another account on Channels.", reconnect: false };
  }
  if (code.includes("CHANNEL") || msg.includes("channel")) {
    return { title: "YouTube channel not accepted", message: "Google couldn't upload to that YouTube channel. Check the channel ID on Channels and that your Google sign-in owns or manages it.", reconnect: false };
  }
  if (code.includes("BUDGET") || msg.includes("budget")) {
    return { title: "Budget not accepted", message: "Google Ads didn't accept this daily budget. See Details for Google's minimum, then try a different amount.", reconnect: false };
  }
  if (code.includes("POLICY") || msg.includes("policy")) {
    return { title: "Ad not accepted", message: "Google Ads didn't accept this ad's text, logo or link. See Details, change it and try again.", reconnect: false };
  }
  if (code.includes("VIDEO") || code.includes("MEDIA") || code.includes("UPLOAD")) {
    return { title: "Google didn't accept this video", message: "Google couldn't use this video. Export the reel again and send the new file.", reconnect: false };
  }
  return { title: "Google Ads didn't accept this", message: "Google Ads couldn't finish this. Try again in a moment.", reconnect: false };
}
