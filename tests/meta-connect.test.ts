import { describe, expect, it } from "vitest";
import { instagramForPage, isAllowedOrigin, metaDeletionStatusUrl, metaDialogUrl, onlyOne, type MetaAssets } from "@/lib/meta/meta";
import { decryptMetaToken, encryptMetaToken, exchangeMetaCode, parseSignedRequest, signMetaState, verifyMetaState } from "@/lib/meta/meta.server";

describe("meta connect", () => {
  it("only sends codes to our own sites", () => {
    expect(isAllowedOrigin("https://gravitypants.com")).toBe(true);
    expect(isAllowedOrigin("https://gravitypants.lovable.app")).toBe(true);
    expect(isAllowedOrigin("https://evil.com")).toBe(false);
    expect(isAllowedOrigin("https://gravitypants.com.evil.com")).toBe(false);
  });
  it("uses the login configuration", () => {
    const u = new URL(metaDialogUrl({ appId: "1", configId: "2", state: "s" }));
    expect(u.pathname).toBe("/v26.0/dialog/oauth");
    expect(u.searchParams.get("config_id")).toBe("2");
    expect(u.searchParams.get("redirect_uri")).toBe("https://gravitypants.com/api/public/meta/callback");
    expect(u.searchParams.has("client_secret")).toBe(false);
  });
  it("sends code exchange credentials in the POST body, never in the address", async () => {
    let seen: { url: string; method: string; body: string } | null = null;
    const original = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      seen = { url: String(input), method: init?.method ?? "GET", body: String(init?.body ?? "") };
      return new Response(JSON.stringify({ access_token: "tok" }), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    try {
      expect(await exchangeMetaCode("the-code", "https://gravitypants.com/api/public/meta/callback", { appId: "1", secret: "s3cret" })).toBe("tok");
    } finally {
      globalThis.fetch = original;
    }
    expect(seen?.url).toBe("https://graph.facebook.com/v26.0/oauth/access_token");
    expect(seen?.url).not.toContain("s3cret");
    expect(seen?.method).toBe("POST");
    expect(seen?.body).toContain("client_secret=s3cret");
    expect(seen?.body).toContain("code=the-code");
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
  it("round-trips tokens and auto-picks a single asset", async () => {
    expect(await decryptMetaToken(await encryptMetaToken("tok", "key"), "key")).toBe("tok");
    expect(onlyOne([{ id: "a" }])?.id).toBe("a");
    expect(onlyOne([{ id: "a" }, { id: "b" }])).toBeNull();
  });
});
