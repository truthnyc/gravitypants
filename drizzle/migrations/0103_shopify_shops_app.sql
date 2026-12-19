ALTER TABLE public.shopify_shops ADD COLUMN app text NOT NULL DEFAULT 'public';
UPDATE public.shopify_shops SET app = 'custom' WHERE app = 'public';
ALTER TABLE public.shopify_shops ADD CONSTRAINT shopify_shops_app_check CHECK (app IN ('public', 'custom'));