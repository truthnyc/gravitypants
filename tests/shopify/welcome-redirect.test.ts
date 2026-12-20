import { describe, expect, it } from "vitest";
import { redirectShopifyWelcome, shopifyWelcomeSearch } from "../../src/lib/shopify/welcome-redirect";

describe("Shopify welcome redirect", () => {
  it("keeps numeric charge ids and additional Shopify values when the router parses the query", () => {
    const values = { plan_handle: "team", charge_id: 12345, shop: "test.myshopify.com", host: "YWJj==", extra: "keep me" };
    expect(shopifyWelcomeSearch(values)).toEqual(values);
  });

  it("permanently redirects while keeping the complete query string unchanged", () => {
    const query = "?plan_handle=team&charge_id=12345&shop=test.myshopify.com&host=YWJj%3D%3D&extra=a+b&extra=a%20b&empty=&encoded=%2f%26";
    const response = redirectShopifyWelcome(new Request(`https://gravitypants.com/welcome${query}`));
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe(`/shopify/welcome${query}`);
  });

  it("returns to the welcome page when Shopify sends no query values", () => {
    const response = redirectShopifyWelcome(new Request("https://gravitypants.com/welcome"));
    expect(response.headers.get("location")).toBe("/shopify/welcome");
  });
});