// Pure rules for Shopify's compliance and uninstall webhooks. No I/O here so the decisions are testable.
export const COMPLIANCE_TOPICS = ["customers/data_request", "customers/redact", "shop/redact"] as const;
export const WEBHOOK_TOPICS = [...COMPLIANCE_TOPICS, "app/uninstalled"] as const;
export type WebhookTopic = (typeof WEBHOOK_TOPICS)[number];
export const isWebhookTopic = (v: unknown): v is WebhookTopic => (WEBHOOK_TOPICS as readonly string[]).includes(v as string);

export type ComplianceStatus = "nothing_stored" | "erased" | "held" | "other_app" | "uninstalled" | "unknown_shop";
export type ComplianceStep = { do: "log" | "mark_uninstalled" | "erase"; status: ComplianceStatus; detail: string };

type ShopState = { app: string; uninstalledAt: string | null } | null;

/**
 * What one verified webhook does.
 * - Shopper requests: the app keeps products and reels only, never shoppers or orders, so there is nothing to send or erase.
 * - A webhook from one app never touches a store saved through the other app.
 * - A store is erased only after its uninstall was recorded; otherwise it is held for a person to check,
 *   because erasing a store that is still installed cannot be undone.
 */
export function complianceStep(topic: WebhookTopic, sentBy: "public" | "custom", shop: ShopState): ComplianceStep {
  if (topic === "customers/data_request" || topic === "customers/redact")
    return { do: "log", status: "nothing_stored", detail: "No shopper or order data is stored for any store." };
  if (!shop) return { do: "log", status: "unknown_shop", detail: "No saved store with this address." };
  if (shop.app !== sentBy) return { do: "log", status: "other_app", detail: `Store is saved through the ${shop.app} app; left untouched.` };
  if (topic === "app/uninstalled") return { do: "mark_uninstalled", status: "uninstalled", detail: "Store marked as uninstalled." };
  if (!shop.uninstalledAt) return { do: "log", status: "held", detail: "Store deletion requested but no uninstall is recorded; kept for manual review." };
  return { do: "erase", status: "erased", detail: "Store sign-in, reels and files removed." };
}
