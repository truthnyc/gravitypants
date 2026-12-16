/** The line a reel's Channels tab shows for a Shopify send; shared by the website and the Shopify app so both read the same. */
export const shopifySendTarget = (shop: string, products: number) => `${shop} · ${products} product${products === 1 ? "" : "s"}`;
