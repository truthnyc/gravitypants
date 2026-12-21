import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), admin: {}, apps: [
  { id: "public", apiKey: "test-public-key", secret: "test-public-secret" },
] }));
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock("@/lib/shopify/apps.server", () => ({ shopifyApps: () => mocks.apps }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mocks.admin }));
vi.mock("@/lib/shopify/app-pricing.server", () => ({ refreshShopSubscription: mocks.refresh }));

import { Route } from "@/routes/api/public/shopify/webhooks";
const post = (Route as unknown as { server: { handlers: { POST: (input: { request: Request }) => Promise<Response> } } }).server.handlers.POST;
const enc = new TextEncoder();
async function request(body: string, secret = "test-public-secret") {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(body)))));
  return new Request("https://example.com/api/public/shopify/webhooks", {
    method: "POST", body, headers: {
      "x-shopify-topic": "app_subscriptions/update", "x-shopify-shop-domain": "demo.myshopify.com",
      "x-shopify-hmac-sha256": signature,
    },
  });
}
afterEach(() => vi.resetAllMocks());
describe("subscription-update webhook", () => {
  it("ignores even non-JSON payloads and refreshes only the header shop after HMAC verification", async () => {
    const response = await post({ request: await request("not JSON: plan_handle=team; shop=other.myshopify.com") });
    expect(response.status).toBe(200);
    expect(mocks.refresh).toHaveBeenCalledExactlyOnceWith(mocks.admin, "demo.myshopify.com", mocks.apps[0]);
  });
  it("rejects invalid HMAC before any plan refresh", async () => {
    const response = await post({ request: await request("{}", "wrong-secret") });
    expect(response.status).toBe(401);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it("acknowledges with 200 even when the lookup fails", async () => {
    mocks.refresh.mockRejectedValueOnce(new Error("Partner API unavailable"));
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      expect((await post({ request: await request("{}") })).status).toBe(200);
      expect(mocks.refresh).toHaveBeenCalledTimes(1);
    } finally { log.mockRestore(); }
  });
});