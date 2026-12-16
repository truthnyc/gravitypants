import { describe, expect, it } from "vitest";
import { shopifySendTarget } from "@/lib/shopify/send-target";

describe("Shopify send line on the reel's Channels tab", () => {
  it("names the store and how many product pages got the reel", () => {
    expect(shopifySendTarget("truthnyc2017.myshopify.com", 1)).toBe("truthnyc2017.myshopify.com · 1 product");
    expect(shopifySendTarget("truthnyc2017.myshopify.com", 3)).toBe("truthnyc2017.myshopify.com · 3 products");
  });
});
