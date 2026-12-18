ALTER TABLE public.shopify_shops ADD COLUMN IF NOT EXISTS display_host text;
COMMENT ON COLUMN public.shopify_shops.display_host IS 'Branded/primary storefront host from Shopify, for display only. API calls always use shop_domain (the permanent myshopify domain).';
CREATE UNIQUE INDEX IF NOT EXISTS shopify_shops_shop_gid_uidx ON public.shopify_shops (shop_gid) WHERE shop_gid IS NOT NULL;