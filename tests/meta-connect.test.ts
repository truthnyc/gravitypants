import { afterEach, describe, expect, it, vi } from "vitest";
import { instagramForPage, isAllowedOrigin, META_REDIRECT_URI, metaConnectIssue, metaDeletionStatusUrl, metaDialogUrl, onlyOne, type MetaAssets } from "@/lib/meta/meta";
import { decodeMetaTokenKey, decryptMetaToken, discoverAssets, encryptMetaToken, exchangeMetaCode, parseSignedRequest, signMetaState, verifyMetaState } from "@/lib/meta/meta.server";

const testKey = "01".repeat(32);
afterEach(() => vi.restoreAllMocks());

describe("meta connect", () => {
  it("only sends codes to our own sites", () => {
    expect(isAllowedOrigin("https://gravitypants.com")).toBe(true);
    expect(isAllowedOrigin("https://gravitypants.lovable.app")).toBe(true);
    expect(isAllowedOrigin("https://evil.com")).toBe(false);
    expect(isAllowedOrigin("https://gravitypants.com.evil.com")).toBe(false);
  });
  it("uses the login configuration and the fixed callback", () => {
    const u = new URL(metaDialogUrl({ appId: "1", configId: "2", state: "s" }));
    expect(u.pathname).toBe("/v26.0/dialog/oauth");
    expect(u.searchParams.get("config_id")).toBe("2");
    expect(u.searchParams.get("redirect_uri")).toBe(META_REDIRECT_URI);
    expect(u.searchParams.get("redirect_uri")).toBe("https://gravitypants.com/api/public/meta/callback");
    expect(u.searchParams.has("client_secret")).toBe(false);
  });
  it("posts all exchange fields with a byte-identical redirect and no credentials in the address", async () => {
    let seen: { url: string; method: string; body: string } | null = null;
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      seen = { url: String(input), method: init?.method ?? "GET", body: String(init?.body ?? "") };
      return new Response(JSON.stringify({ access_token: "tok" }), { status: 200, headers: { "content-type": "application/json" } });
    }));
    expect(await exchangeMetaCode("the-code", { appId: "1", secret: "s3cret" })).toBe("tok");
    expect(seen?.url).toBe("https://graph.facebook.com/v26.0/oauth/access_token");
    expect(seen?.url).not.toContain("s3cret");
    expect(seen?.method).toBe("POST");
    const body = new URLSearchParams(seen?.body ?? "");
    expect(body.get("client_id")).toBe("1");
    expect(body.get("client_secret")).toBe("s3cret");
    expect(body.get("code")).toBe("the-code");
    expect(body.get("redirect_uri")).toBe(META_REDIRECT_URI);
    expect(body.get("redirect_uri")).toBe(new URL(metaDialogUrl({ appId: "1", configId: "2", state: "s" })).searchParams.get("redirect_uri"));
    vi.unstubAllGlobals();
  });
  it("requires exactly 32 decoded key bytes and encrypts new tokens with that key", async () => {
    expect(decodeMetaTokenKey(testKey)).toHaveLength(32);
    expect(() => decodeMetaTokenKey("abcd")).toThrow("64 hexadecimal characters (32 decoded bytes)");
    expect(() => decodeMetaTokenKey("g".repeat(64))).toThrow("64 hexadecimal characters");
    const encrypted = await encryptMetaToken("tok", testKey);
    expect(encrypted.startsWith("v2:")).toBe(true);
    expect(await decryptMetaToken(encrypted, testKey)).toBe("tok");
  });
  it("keeps discovery successful when business and permission lookups fail", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.pathname.endsWith("/me") && url.searchParams.get("fields") === "id,name") return Response.json({ id: "42", name: "Brand" });
      if (url.pathname.endsWith("/me/adaccounts") || url.pathname.endsWith("/me/accounts")) return Response.json({ data: [] });
      return Response.json({ error: { message: "Unsupported lookup", type: "OAuthException", code: 100, error_subcode: 33 } }, { status: 400 });
    }));
    const result = await discoverAssets("tok");
    expect(result.me.id).toBe("42");
    expect(result.assets).toEqual({ adAccounts: [], pages: [], instagram: [], pixels: [] });
    expect(result.health.clientBusinessId).toBeNull();
    expect(result.health.permissions).toBeNull();
    expect(log.mock.calls.some(([step]) => String(step).includes("client_business_id"))).toBe(true);
    expect(log.mock.calls.some(([step]) => String(step).includes("permissions"))).toBe(true);
    expect(log.mock.calls.flat().join(" ")).not.toContain("tok");
    vi.unstubAllGlobals();
  });
  it("explains callback failures without exposing provider responses", () => {
    expect(metaConnectIssue("error", "token_exchange")).toContain("app credentials");
    expect(metaConnectIssue("cancelled")).toContain("cancelled");
    expect(metaConnectIssue("missing_permissions")).toContain("permissions");
  });
  it("returns a canonical deletion status URL with the exact confirmation code", () => {
    const code = "123e4567-e89b-42d3-a456-426614174000";
    const u = new URL(metaDeletionStatusUrl(code));
    expect(u.origin).toBe("https://gravitypants.com");
    expect(u.pathname).toBe("/meta-deletion-status");
    expect(u.searchParams.get("code")).toBe(code);
    expect(u.searchParams.has("utm_source")).toBe(false);
  });
  it("allows a shared Page with no linked Instagram identity", () => {
    const assets: MetaAssets = { adAccounts: [], pages: [{ id: "12", name: "Brand" }], instagram: [], pixels: [] };
    expect(instagramForPage(assets, "12")).toEqual([]);
    expect(onlyOne(instagramForPage(assets, "12"))).toBeNull();
  });
  it("does not borrow another Page's Instagram identity", () => {
    const assets: MetaAssets = { adAccounts: [], pages: [], instagram: [{ id: "34", name: "Brand", pageId: "12" }], pixels: [] };
    expect(instagramForPage(assets, "99")).toEqual([]);
    expect(instagramForPage(assets, "12").map((account) => account.id)).toEqual(["34"]);
  });
  it("rejects tampered and expired state", async () => {
    const t = await signMetaState({ ws: "w", uid: "u", origin: "https://gravitypants.com", exp: Date.now() + 1000 }, "k");
    expect((await verifyMetaState(t, "k"))?.ws).toBe("w");
    expect(await verifyMetaState(t, "other")).toBeNull();
    const old = await signMetaState({ ws: "w", uid: "u", origin: "x", exp: Date.now() - 1 }, "k");
    expect(await verifyMetaState(old, "k")).toBeNull();
  });
  it("verifies signed_request", async () => {
    const payload = Buffer.from(JSON.stringify({ algorithm: "HMAC-SHA256", user_id: "42" })).toString("base64url");
    const { createHmac } = await import("node:crypto");
    const sig = createHmac("sha256", "sec").update(payload).digest("base64url");
    expect(await parseSignedRequest(`${sig}.${payload}`, "sec")).toBe("42");
    expect(await parseSignedRequest(`${sig}.${payload}`, "bad")).toBeNull();
  });
  it("auto-picks only a single asset", () => {
    expect(onlyOne([{ id: "a" }])?.id).toBe("a");
    expect(onlyOne([{ id: "a" }, { id: "b" }])).toBeNull();
  });
});
