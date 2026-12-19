// Pure Google Ads connection and send rules (browser- and server-safe, tested).
import { z } from "zod";

/** Single Google Ads API version for every call. */
export const GOOGLE_ADS_API_VERSION = "v26";
export const GOOGLE_ADS_CALLBACK_PATH = "/api/public/google-ads/connect";
/** Fixed redirect registered in the Google Cloud project; never derived from the request. */
export const GOOGLE_ADS_REDIRECT_URI = `https://gravitypants.com${GOOGLE_ADS_CALLBACK_PATH}`;
export const GOOGLE_ADS_SCOPE = "https://www.googleapis.com/auth/adwords";

export const googleAdsConnectSearchSchema = z.object({
  google: z.enum(["connected", "error", "expired", "cancelled", "missing_permissions", "no_accounts"]).optional(),
  gstep: z.string().regex(/^[a-z_]+$/).max(40).optional(),
});

/** Short, safe callback wording; Google's own responses stay in server logs. */
export function googleAdsConnectIssue(status: string, step?: string) {
  if (status === "cancelled") return "Google Ads connection was cancelled before it finished.";
  if (status === "missing_permissions") return "Google didn't share access to Google Ads. Tick the Google Ads box when you sign in.";
  if (status === "expired") return "Your Google sign-in expired. Start again.";
  if (status === "no_accounts") return "That Google account has no Google Ads account. Sign in with the Google account that manages your ads.";
  const reasons: Record<string, string> = {
    configuration: "Google Ads connection isn't set up yet.",
    request: "Google returned an incomplete sign-in response.",
    workspace: "Only the account owner can connect Google Ads.",
    plan: "Google Ads connections are part of Team. Check your workspace plan before trying again.",
    token_exchange: "Google couldn't verify the sign-in code.",
    refresh_token: "Google didn't grant ongoing access. Remove Gravity Pants from your Google account's connected apps, then connect again.",
    discovery: "Google approved the connection, but your ad accounts couldn't be read.",
    encryption: "Google approved the connection, but the sign-in couldn't be protected.",
    save: "Google approved the connection, but it couldn't be saved.",
  };
  return (step ? reasons[step] : undefined) ?? "Google Ads didn't connect. Try again.";
}

/** Public sign-in URL: client id and state only, never the client secret. */
export function googleAdsAuthUrl(o: { clientId: string; state: string }) {
  const p = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: GOOGLE_ADS_REDIRECT_URI,
    response_type: "code",
    scope: `${GOOGLE_ADS_SCOPE} openid email`,
    access_type: "offline",
    prompt: "consent",
    state: o.state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

/** A YouTube channel ID from what the owner pasted: the bare ID or a youtube.com/channel/ link. Handles cannot be resolved without YouTube access. */
export function youtubeChannelId(input: string): string | null {
  return input.trim().match(/(?:^|\/channel\/)(UC[\w-]{22})(?:[/?#]|$)/)?.[1] ?? null;
}

/** What is left after a disconnect is deleted this many days later. */
export const PURGE_DAYS = 30;
export const purgeAfter = (from: Date) => new Date(from.getTime() + PURGE_DAYS * 86_400_000);
/** "Account name · Portrait" -> "Portrait": the reel keeps its sent line without the ad account's name. */
export const sendTargetWithoutAccount = (target: string | null) => (target && target.includes(" · ") ? target.slice(target.lastIndexOf(" · ") + 3) : target);

/** An ad account the signed-in Google user can reach, directly or through a manager account. */
export type GoogleAdsAccount = { id: string; name: string; currency?: string; timeZone?: string; managerId?: string; managerName?: string };

export const isCustomerId = (s: string) => /^\d{6,12}$/.test(s);
/** 1234567890 -> 123-456-7890, the way Google Ads shows it. */
export const formatCustomerId = (id: string) => (/^\d{10}$/.test(id) ? `${id.slice(0, 3)}-${id.slice(3, 6)}-${id.slice(6)}` : id);

/** Directly reachable accounts win over the same account seen through a manager; managers themselves are never offered. */
export function mergeAccounts(lists: GoogleAdsAccount[][]): GoogleAdsAccount[] {
  const out = new Map<string, GoogleAdsAccount>();
  for (const a of lists.flat()) {
    const seen = out.get(a.id);
    if (!seen || (seen.managerId && !a.managerId)) out.set(a.id, a);
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Sizes Google's video placements take: Shorts, in-stream and feeds. Video only; GIFs are never offered. */
export const GOOGLE_ADS_FORMATS: Record<string, string> = { "9:16": "Shorts", "16:9": "In-stream", "1:1": "Feeds", "4:5": "Feeds" };
export const canSendToGoogleAds = (f: { kind: string; ratio: string }) => f.kind === "mp4" && f.ratio in GOOGLE_ADS_FORMATS;

/** Files over this size are refused before upload (Google's own asset limit for this route). */
export const GOOGLE_ADS_MAX_BYTES = 64 * 1024 * 1024;

/** YouTube titles: at most 100 characters and no angle brackets. */
export function videoTitle(reelName: string, ratio: string) {
  const clean = reelName.replace(/[<>]/g, "").replace(/\s+/g, " ").trim() || "Reel";
  const suffix = ` · ${ratio}`;
  return `${clean.slice(0, 100 - suffix.length).trimEnd()}${suffix}`;
}

/** Chunk size for a resumable upload: about 8 MB, rounded down to the granularity Google asks for. */
export function chunkSize(granularity: number, target = 8 * 1024 * 1024) {
  const g = Number.isFinite(granularity) && granularity > 0 ? Math.floor(granularity) : 262_144;
  return Math.max(g, Math.floor(target / g) * g);
}

export type GoogleAdsAssetState = "uploading" | "processing" | "ready" | "failed";
export const assetStateLabel = (s: string) => ({ uploading: "Uploading", processing: "Processing", ready: "Ready", failed: "Failed" })[s] ?? "Processing";

/** How long to wait before the next processing check: 20s, 40s, 80s… capped at 10 minutes. */
export const pollDelayMs = (attempts: number) => Math.min(600_000, 20_000 * 2 ** Math.max(0, Math.min(attempts, 10)));
/** Processing is abandoned after a day so a stuck video shows Failed with Retry instead of waiting forever. */
export const POLL_GIVE_UP_MS = 24 * 3_600_000;
