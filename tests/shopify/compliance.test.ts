import { describe, expect, it } from "vitest";
import { verifyWebhookHmac } from "@/lib/shopify/shopify.server";
import { complianceStep } from "@/lib/shopify/compliance";
import { partnerConfig } from "@/lib/shopify/app-pricing.server";
import { appGid } from "@/lib/shopify/app-pricing";

const apps = [
  { id: "public" as const, apiKey: "pub-key", secret: "pub-secret" },
  { id: "custom" as const, apiKey: "cus-key", secret: "cus-secret" },
];
const enc = new TextEncoder();
async function sign(body: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)))));
}
const body = JSON.stringify({ shop_id: 1, shop_domain: "demo.myshopify.com" });

describe("Shopify webhook signature", () => {
  it("accepts a body signed by either app and says which", async () => {
    expect((await verifyWebhookHmac(enc.encode(body), await sign(body, "pub-secret"), apps))?.id).toBe("public");
    expect((await verifyWebhookHmac(enc.encode(body), await sign(body, "cus-secret"), apps))?.id).toBe("custom");
  });
  it("refuses a wrong secret, a changed body and a missing header", async () => {
    expect(await verifyWebhookHmac(enc.encode(body), await sign(body, "other"), apps)).toBeNull();
    expect(await verifyWebhookHmac(enc.encode(body + " "), await sign(body, "pub-secret"), apps)).toBeNull();
    expect(await verifyWebhookHmac(enc.encode(body), null, apps)).toBeNull();
    expect(await verifyWebhookHmac(enc.encode(body), "", apps)).toBeNull();
  });
});

describe("Shopify compliance rules", () => {
  const live = { app: "public", uninstalledAt: null };
  const gone = { app: "public", uninstalledAt: "2026-12-01T00:00:00Z" };
  it("shopper requests have nothing to send or erase", () => {
    expect(complianceStep("customers/data_request", "public", live)).toMatchObject({ do: "log", status: "nothing_stored" });
    expect(complianceStep("customers/redact", "custom", null)).toMatchObject({ do: "log", status: "nothing_stored" });
  });
  it("erases a store only after its uninstall was recorded", () => {
    expect(complianceStep("shop/redact", "public", gone)).toMatchObject({ do: "erase", status: "erased" });
    expect(complianceStep("shop/redact", "public", live)).toMatchObject({ do: "log", status: "held" });
  });
  it("one app never touches a store saved through the other", () => {
    expect(complianceStep("shop/redact", "custom", gone)).toMatchObject({ do: "log", status: "other_app" });
    expect(complianceStep("app/uninstalled", "custom", live)).toMatchObject({ do: "log", status: "other_app" });
  });
  it("marks an uninstall and ignores unknown stores", () => {
    expect(complianceStep("app/uninstalled", "public", live)).toMatchObject({ do: "mark_uninstalled" });
    expect(complianceStep("shop/redact", "public", null)).toMatchObject({ do: "log", status: "unknown_shop" });
  });
});

describe("Shopify billing settings per app", () => {
  const shared = { ["SHOPIFY_PARTNER" + "_ORG_ID"]: "123", SHOPIFY_PARTNER_API_ACCESS_TOKEN: "t" };
  it("each app reads its own app id and handle", () => {
    const env = { ...shared, SHOPIFY_APP_GID: "gid://partners/App/461015023617", SHOPIFY_APP_HANDLE: "custom-h", SHOPIFY_PUBLIC_APP_GID: "434280038401", SHOPIFY_PUBLIC_APP_HANDLE: "public-h" };
    expect(partnerConfig("custom", env)).toMatchObject({ appId: "gid://shopify/App/461015023617", appHandle: "custom-h", configured: true });
    expect(partnerConfig("public", env)).toMatchObject({ appId: "gid://shopify/App/434280038401", appHandle: "public-h", configured: true });
  });
  it("an app without its own settings is not configured and never borrows the other app's", () => {
    const env = { ...shared, SHOPIFY_APP_GID: "gid://partners/App/461015023617", SHOPIFY_APP_HANDLE: "custom-h" };
    expect(partnerConfig("public", env)).toMatchObject({ appId: undefined, configured: false });
    expect(partnerConfig("custom", env).configured).toBe(true);
  });
  it("names the app in the form each Partner lookup accepts", () => {
    expect(appGid("gid://shopify/App/434280038401", "partners")).toBe("gid://partners/App/434280038401");
    expect(appGid("gid://partners/App/434280038401", "shopify")).toBe("gid://shopify/App/434280038401");
    expect(appGid("", "shopify")).toBeNull();
  });
  it("an app id that is not a number is not configured", () => {
    const env = { ...shared, SHOPIFY_APP_GID: "gid://shopify/Shop/1", SHOPIFY_APP_HANDLE: "custom-h" };
    expect(partnerConfig("custom", env)).toMatchObject({ appId: undefined, configured: false });
  });
});
