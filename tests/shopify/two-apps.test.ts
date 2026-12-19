import { describe, expect, it } from "vitest";
import { appByApiKey, appById, embeddedApiKey, shopifyApps, webConnectApp } from "@/lib/shopify/apps.server";
import { signState, stateApp, verifySessionTokenForApps, verifyState } from "@/lib/shopify/shopify.server";

const ENV = { SHOPIFY_PUBLIC_API_KEY: "pub-key", SHOPIFY_PUBLIC_API_SECRET: "pub-secret", SHOPIFY_API_KEY: "cus-key", SHOPIFY_API_SECRET: "cus-secret" };
const apps = shopifyApps(ENV);

const b64url = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function token(aud: string, secret: string, extra: Record<string, unknown> = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(JSON.stringify({ aud, dest: "https://shop.myshopify.com", exp: now + 60, nbf: now - 5, ...extra }))}`;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  return `${body}.${b64url(String.fromCharCode(...sig))}`;
}

describe("two Shopify apps", () => {
  it("lists configured apps and skips one missing a secret", () => {
    expect(apps.map((a) => a.id)).toEqual(["public", "custom"]);
    expect(shopifyApps({ SHOPIFY_API_KEY: "cus-key", SHOPIFY_API_SECRET: "cus-secret", SHOPIFY_PUBLIC_API_KEY: "pub-key" }).map((a) => a.id)).toEqual(["custom"]);
    expect(shopifyApps({})).toEqual([]);
    expect(appById("public", apps)?.apiKey).toBe("pub-key");
    expect(appByApiKey("cus-key", apps)?.id).toBe("custom");
    expect(appByApiKey("nope", apps)).toBeNull();
  });

  it("verifies a public-app token as public", async () => {
    const r = await verifySessionTokenForApps(await token("pub-key", "pub-secret"), apps);
    expect([r.shop, r.app.id]).toEqual(["shop.myshopify.com", "public"]);
  });
  it("verifies a custom-app token as custom", async () => {
    const r = await verifySessionTokenForApps(await token("cus-key", "cus-secret"), apps);
    expect([r.shop, r.app.id]).toEqual(["shop.myshopify.com", "custom"]);
  });
  it("refuses a public audience signed with the custom secret", async () => {
    await expect(verifySessionTokenForApps(await token("pub-key", "cus-secret"), apps)).rejects.toThrow("Invalid token signature");
  });
  it("refuses an unknown audience, and an app that is not configured", async () => {
    await expect(verifySessionTokenForApps(await token("other-key", "pub-secret"), apps)).rejects.toThrow("Token audience mismatch");
    await expect(verifySessionTokenForApps(await token("pub-key", "pub-secret"), shopifyApps({ SHOPIFY_API_KEY: "cus-key", SHOPIFY_API_SECRET: "cus-secret" }))).rejects.toThrow("Token audience mismatch");
  });
  it("still runs the existing checks after choosing the app", async () => {
    await expect(verifySessionTokenForApps(await token("pub-key", "pub-secret", { exp: 1 }), apps)).rejects.toThrow("Token expired");
    await expect(verifySessionTokenForApps("not-a-token", apps)).rejects.toThrow("Malformed session token");
  });

  it("gives the embedded page the custom key only for stores saved as custom", () => {
    expect(embeddedApiKey("custom", apps)).toBe("cus-key");
    expect(embeddedApiKey("public", apps)).toBe("pub-key");
    expect(embeddedApiKey(null, apps)).toBe("pub-key");
    const customOnly = shopifyApps({ SHOPIFY_API_KEY: "cus-key", SHOPIFY_API_SECRET: "cus-secret" });
    expect(embeddedApiKey(null, customOnly)).toBe("cus-key");
    expect(embeddedApiKey(null, [])).toBe("");
  });

  it("connects websites through the custom app until the public app is approved, else whichever is configured", () => {
    expect(webConnectApp(apps)?.id).toBe("custom");
    expect(webConnectApp(shopifyApps({ SHOPIFY_PUBLIC_API_KEY: "pub-key", SHOPIFY_PUBLIC_API_SECRET: "pub-secret" }))?.id).toBe("public");
    expect(webConnectApp(apps, "public")?.id).toBe("public");
    expect(webConnectApp(shopifyApps({ SHOPIFY_API_KEY: "cus-key", SHOPIFY_API_SECRET: "cus-secret" }), "public")?.id).toBe("custom");
    expect(webConnectApp([])).toBeNull();
  });

  it("verifies the connect state with the app that started the flow", async () => {
    const st = { ws: "w", uid: "u", shop: "a.myshopify.com", exp: Date.now() + 60_000, app: "public" as const };
    const tok = await signState(st, "pub-secret");
    expect(stateApp(tok)).toBe("public");
    expect(await verifyState(tok, appById(stateApp(tok), apps)!.secret)).toEqual(st);
    // Renaming the app in the state does not help: the other app's secret never signed it.
    const forged = `${b64url(JSON.stringify({ ...st, app: "custom" }))}.${tok.split(".")[1]}`;
    expect(await verifyState(forged, appById(stateApp(forged), apps)!.secret)).toBeNull();
    // States issued before two apps existed carry no app and were signed by the custom app.
    const old = await signState({ ws: "w", uid: "u", shop: "a.myshopify.com", exp: Date.now() + 60_000 }, "cus-secret");
    expect(stateApp(old)).toBe("custom");
  });
});
