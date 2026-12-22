import { getShopifyConfig } from "./config.functions";

/**
 * Loader for the embedded Shopify pages. The first page load is signed by Shopify, which tells the server
 * which app is loading. Moving between pages inside the app carries no signature, so the key already on the
 * page is kept instead of asking again.
 */
export function loadShopifyConfig(): Promise<{ apiKey: string }> | { apiKey: string } {
  if (typeof document !== "undefined") {
    const apiKey = document.querySelector('meta[name="shopify-api-key"]')?.getAttribute("content");
    if (apiKey) return { apiKey };
  }
  return getShopifyConfig();
}
