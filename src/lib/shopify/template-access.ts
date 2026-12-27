type ShopTemplate = {
  source: string;
  status: string;
  shopify_stores?: string[] | null;
  format?: string | null;
  settings: unknown;
};

/** Only shared or explicitly assigned published portrait templates enter any shop operation. */
export function templateForShop(t: ShopTemplate, shop: string): boolean {
  const settings = t.settings as { primary_format?: string; frames?: unknown[] } | null;
  return t.source === "system" && t.status === "published"
    && (!t.shopify_stores?.length || t.shopify_stores.includes(shop))
    && (settings?.primary_format ?? t.format ?? "9:16") === "9:16"
    && (settings?.frames?.length ?? 0) > 0;
}

/** Never sign a template's arbitrary customer file as a thumbnail. */
export function templateThumbnailPath(id: string, path: string | null): string | null {
  return path?.startsWith(`system/templates/${id}/`) && !path.includes("..") ? path : null;
}