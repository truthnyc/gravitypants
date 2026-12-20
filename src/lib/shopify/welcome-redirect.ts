export function shopifyWelcomeSearch(s: Record<string, unknown>) {
  return {
    ...s,
    plan_handle: typeof s["plan_handle"] === "string" ? s["plan_handle"] : undefined,
    charge_id: typeof s["charge_id"] === "string" || typeof s["charge_id"] === "number" ? s["charge_id"] : undefined,
    shop: typeof s["shop"] === "string" ? s["shop"] : undefined,
    host: typeof s["host"] === "string" ? s["host"] : undefined,
  };
}

/** Preserve Shopify's complete query string without parsing or rebuilding its values. */
export function redirectShopifyWelcome(request: Request): Response {
  const search = new URL(request.url).search;
  return new Response(null, {
    status: 301,
    headers: { location: `/shopify/welcome${search}` },
  });
}