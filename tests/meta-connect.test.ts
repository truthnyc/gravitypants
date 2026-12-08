import { describe, expect, it } from "vitest";
import { isAllowedOrigin, metaDeletionStatusUrl, metaDialogUrl, onlyOne } from "@/lib/meta/meta";
import { parseSignedRequest, signMetaState, verifyMetaState, encryptMetaToken, decryptMetaToken } from "@/lib/meta/meta.server";

describe("meta connect", () => {
  it("only sends codes to our own sites", () => {
    expect(isAllowedOrigin("https://gravitypants.com")).toBe(true);
    expect(isAllowedOrigin("https://gravitypants.lovable.app")).toBe(true);
    expect(isAllowedOrigin("https://evil.com")).toBe(false);
    expect(isAllowedOrigin("https://gravitypants.com.evil.com")).toBe(false);
  });
  it("uses the login configuration", () => {
    const u = new URL(metaDialogUrl({ appId: "1", configId: "2", redirectUri: "https://gravitypants.com/api/public/meta/callback", state: "s" }));
    expect(u.searchParams.get("config_id")).toBe("2");
  });
  it("returns a canonical deletion status URL with the exact confirmation code", () => {
    const code = "123e4567-e89b-42d3-a456-426614174000";
    const u = new URL(metaDeletionStatusUrl(code));
    expect(u.origin).toBe("https://gravitypants.com");
    expect(u.pathname).toBe("/meta-deletion");
    expect(u.searchParams.get("code")).toBe(code);
    expect(u.searchParams.has("utm_source")).toBe(false);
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
