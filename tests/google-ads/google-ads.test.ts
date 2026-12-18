import { describe, expect, it } from "vitest";
import { GOOGLE_ADS_REDIRECT_URI, assetStateLabel, canSendToGoogleAds, chunkSize, formatCustomerId, googleAdsAuthUrl, googleAdsConnectIssue, mergeAccounts, pollDelayMs, videoTitle } from "@/lib/google-ads/google-ads";
import { friendlyGoogleAdsError } from "@/lib/google-ads/errors";
import { accountsFromClients, googleErrorInfo, signGoogleAdsState, verifyGoogleAdsState } from "@/lib/google-ads/google-ads.server";
import { pickGoogleAdsExport } from "@/lib/reels/bulk-send";

describe("Google Ads sign-in", () => {
  it("always returns to the one fixed address on gravitypants.com", () => {
    const u = new URL(googleAdsAuthUrl({ clientId: "cid", state: "s" }));
    expect(GOOGLE_ADS_REDIRECT_URI).toBe("https://gravitypants.com/api/public/google-ads/connect");
    expect(u.searchParams.get("redirect_uri")).toBe(GOOGLE_ADS_REDIRECT_URI);
    expect(u.searchParams.get("access_type")).toBe("offline");
    expect(u.searchParams.get("scope")).toContain("https://www.googleapis.com/auth/adwords");
    expect(u.toString()).not.toContain("secret");
  });
  it("rejects a tampered or expired state", async () => {
    const st = { ws: "w", uid: "u", origin: "https://gravitypants.com", exp: Date.now() + 60_000 };
    const tok = await signGoogleAdsState(st, "secret");
    expect(await verifyGoogleAdsState(tok, "secret")).toEqual(st);
    expect(await verifyGoogleAdsState(tok, "other")).toBeNull();
    expect(await verifyGoogleAdsState(`x${tok}`, "secret")).toBeNull();
    expect(await verifyGoogleAdsState(tok, "secret", st.exp + 1)).toBeNull();
    expect(await verifyGoogleAdsState("garbage", "secret")).toBeNull();
  });
  it("explains each way connecting can stop", () => {
    expect(googleAdsConnectIssue("cancelled")).toContain("cancelled");
    expect(googleAdsConnectIssue("no_accounts")).toContain("no Google Ads account");
    expect(googleAdsConnectIssue("error", "workspace")).toBe("Only the account owner can connect Google Ads.");
    expect(googleAdsConnectIssue("error", "unknown_step")).toBe("Google Ads didn't connect. Try again.");
  });
});

describe("choosing an ad account", () => {
  const row = (id: string, o: Record<string, unknown> = {}) => ({ customerClient: { id, descriptiveName: `Name ${id}`, manager: false, status: "ENABLED", currencyCode: "USD", timeZone: "America/New_York", ...o } });
  it("offers a plain account as itself", () => {
    expect(accountsFromClients("111", [row("111")])).toEqual([{ id: "111", name: "Name 111", currency: "USD", timeZone: "America/New_York" }]);
  });
  it("offers a manager's enabled accounts through the manager, never the manager itself", () => {
    const out = accountsFromClients("900", [row("900", { manager: true, descriptiveName: "Agency" }), row("111"), row("222", { status: "CANCELED" }), row("333", { manager: true })]);
    expect(out).toEqual([{ id: "111", name: "Name 111", currency: "USD", timeZone: "America/New_York", managerId: "900", managerName: "Agency" }]);
  });
  it("prefers direct access when an account is also reachable through a manager", () => {
    const merged = mergeAccounts([[{ id: "111", name: "B shop", managerId: "900" }], [{ id: "111", name: "B shop" }, { id: "222", name: "A shop" }]]);
    expect(merged).toEqual([{ id: "222", name: "A shop" }, { id: "111", name: "B shop" }]);
  });
  it("shows the account number the way Google Ads does", () => { expect(formatCustomerId("1234567890")).toBe("123-456-7890"); });
});

describe("sending a reel", () => {
  it("offers MP4 in 9:16, 16:9, 1:1 and 4:5 only; never GIFs or 5:4", () => {
    expect(["9:16", "16:9", "1:1", "4:5"].every((ratio) => canSendToGoogleAds({ kind: "mp4", ratio }))).toBe(true);
    expect(canSendToGoogleAds({ kind: "gif", ratio: "9:16" })).toBe(false);
    expect(canSendToGoogleAds({ kind: "mp4", ratio: "5:4" })).toBe(false);
    expect(canSendToGoogleAds({ kind: "mp4", ratio: "other" })).toBe(false);
  });
  it("picks the newest export's video, vertical first", () => {
    const f = (ratio: string, stamp: string, kind = "mp4") => ({ ratio, stamp, kind });
    expect(pickGoogleAdsExport([f("9:16", "1"), f("4:5", "2"), f("16:9", "2"), f("9:16", "2", "gif")])).toEqual(f("16:9", "2"));
    expect(pickGoogleAdsExport([f("9:16", "1"), f("1:1", "2", "gif")])).toBeNull();
    expect(pickGoogleAdsExport([])).toBeNull();
  });
  it("makes a YouTube-safe title of at most 100 characters", () => {
    expect(videoTitle("  Spring <sale>  launch ", "9:16")).toBe("Spring sale launch · 9:16");
    const long = videoTitle("x".repeat(300), "16:9");
    expect(long.length).toBe(100);
    expect(long.endsWith(" · 16:9")).toBe(true);
    expect(videoTitle("", "1:1")).toBe("Reel · 1:1");
  });
  it("uploads in pieces that match Google's granularity", () => {
    expect(chunkSize(262_144)).toBe(8 * 1024 * 1024);
    expect(chunkSize(3_000_000) % 3_000_000).toBe(0);
    expect(chunkSize(0)).toBe(8 * 1024 * 1024);
    expect(chunkSize(20_000_000)).toBe(20_000_000);
  });
  it("waits longer between processing checks, up to ten minutes", () => {
    expect(pollDelayMs(0)).toBe(20_000);
    expect(pollDelayMs(2)).toBe(80_000);
    expect(pollDelayMs(50)).toBe(600_000);
  });
  it("names the four states", () => { expect(["uploading", "processing", "ready", "failed"].map(assetStateLabel)).toEqual(["Uploading", "Processing", "Ready", "Failed"]); });
});

describe("Google Ads errors", () => {
  it("reads Google Ads and sign-in error shapes without keeping the rest of the response", () => {
    const ads = JSON.stringify({ error: { code: 403, message: "The caller does not have permission", status: "PERMISSION_DENIED", details: [{ errors: [{ errorCode: { authorizationError: "USER_PERMISSION_DENIED" }, message: "User doesn't have permission to access customer." }] }] }, access_token: "leak" });
    expect(googleErrorInfo(403, ads)).toEqual({ status: 403, code: "USER_PERMISSION_DENIED", message: "User doesn't have permission to access customer." });
    expect(googleErrorInfo(400, JSON.stringify({ error: "invalid_grant", error_description: "Token has been expired or revoked." }))).toEqual({ status: 400, code: "INVALID_GRANT", message: "Token has been expired or revoked." });
    expect(googleErrorInfo(502, "<html>")).toEqual({ status: 502, message: "Google returned an unreadable response." });
  });
  it("uses plain words and keeps Google's wording under details", () => {
    const denied = friendlyGoogleAdsError({ status: 403, code: "USER_PERMISSION_DENIED", message: "User doesn't have permission to access customer." });
    expect(denied.title).toBe("Missing permission");
    expect(denied.message).not.toContain("customer");
    expect(denied.details).toContain("USER_PERMISSION_DENIED");
    expect(friendlyGoogleAdsError({ status: 400, code: "INVALID_GRANT" }).reconnect).toBe(true);
    expect(friendlyGoogleAdsError({ status: 429 }).title).toBe("Google Ads is busy");
    expect(friendlyGoogleAdsError({}).details).toBeNull();
  });
});

describe("saved Google sign-in", () => {
  it("is stored encrypted and only opens with the same key", async () => {
    const { encryptGoogleToken, decryptGoogleToken } = await import("@/lib/google-ads/google-ads.server");
    const env = { clientId: "c", secret: "s", tokenKey: "k".repeat(64), developerToken: null };
    const stored = await encryptGoogleToken("refresh-token-value", env);
    expect(stored).not.toContain("refresh-token-value");
    expect(await decryptGoogleToken(stored, env)).toBe("refresh-token-value");
    await expect(decryptGoogleToken(stored, { ...env, tokenKey: "z".repeat(64) })).rejects.toThrow();
  });
});
