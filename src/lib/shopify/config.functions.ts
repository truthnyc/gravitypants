import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/** The Shopify API key (client id) is public by design; App Bridge needs the client id of the app that is
 *  loading the page. The app is taken only from Shopify's signature on the page address, never from a store
 *  lookup, so nobody can ask which app a named store uses. Unsigned requests get the same default for every store. */
export const getShopifyConfig = createServerFn({ method: "GET" }).handler(async () => {
  const { embeddedApiKey, shopifyApps } = await import("./apps.server");
  const { signedEmbeddedApp } = await import("./shopify.server");
  const apps = shopifyApps();
  let signed: string | null = null;
  try {
    signed = (await signedEmbeddedApp(new URL(getRequest().url).searchParams, apps))?.id ?? null;
  } catch {
    signed = null;
  }
  return { apiKey: embeddedApiKey(signed, apps) };
});
