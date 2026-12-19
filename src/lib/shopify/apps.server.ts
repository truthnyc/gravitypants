// The two Shopify apps this backend serves: the public App Store app and the custom app.
// Credentials are read per request (process.env is undefined at module scope) and never logged.
export type ShopifyAppId = "public" | "custom";
export type ShopifyApp = { id: ShopifyAppId; apiKey: string; secret: string };
type Env = Record<string, string | undefined>;

const SOURCES: { id: ShopifyAppId; key: string; secret: string }[] = [
  { id: "public", key: "SHOPIFY_PUBLIC_API_KEY", secret: "SHOPIFY_PUBLIC_API_SECRET" },
  { id: "custom", key: "SHOPIFY_API_KEY", secret: "SHOPIFY_API_SECRET" },
];

export const isShopifyAppId = (v: unknown): v is ShopifyAppId => v === "public" || v === "custom";

/** Configured apps, public first; an app missing either of its two secrets is skipped. */
export function shopifyApps(env: Env = process.env): ShopifyApp[] {
  const apps: ShopifyApp[] = [];
  for (const s of SOURCES) {
    const apiKey = env[s.key];
    const secret = env[s.secret];
    if (apiKey && secret) apps.push({ id: s.id, apiKey, secret });
  }
  return apps;
}

export const appById = (id: unknown, apps: ShopifyApp[] = shopifyApps()) => apps.find((a) => a.id === id) ?? null;
export const appByApiKey = (apiKey: unknown, apps: ShopifyApp[] = shopifyApps()) =>
  (typeof apiKey === "string" && apiKey ? apps.find((a) => a.apiKey === apiKey) : undefined) ?? null;

/**
 * The app the website "Connect your store" flow starts with. Shopify refuses to install the public
 * app on merchant stores until it passes App Store review, so it is the custom app until then;
 * set this to "public" once the public app is approved.
 */
export const WEB_CONNECT_APP: ShopifyAppId = "custom";
const other = (id: ShopifyAppId): ShopifyAppId => (id === "public" ? "custom" : "public");

/** Website "Connect your store" uses WEB_CONNECT_APP when it is configured, else the other app. */
export const webConnectApp = (apps: ShopifyApp[] = shopifyApps(), preferred: ShopifyAppId = WEB_CONNECT_APP) =>
  appById(preferred, apps) ?? appById(other(preferred), apps);

/** Client ID for the embedded page's App Bridge tag: the custom app only for stores saved as custom. */
export function embeddedApiKey(rowApp: string | null | undefined, apps: ShopifyApp[] = shopifyApps()) {
  const custom = appById("custom", apps);
  if (rowApp === "custom" && custom) return custom.apiKey;
  return (appById("public", apps) ?? custom)?.apiKey ?? "";
}
