ALTER TABLE public.shopify_shops
  ADD COLUMN staff_plan text,
  ADD COLUMN staff_plan_until timestamptz;
ALTER TABLE public.shopify_shops
  ADD CONSTRAINT shopify_shops_staff_plan_check CHECK (staff_plan IS NULL OR staff_plan IN ('starter','team'));
ALTER TABLE public.shopify_shops DROP CONSTRAINT shopify_shops_plan_handle_check;
ALTER TABLE public.shopify_shops
  ADD CONSTRAINT shopify_shops_plan_handle_check CHECK (plan_handle IN ('free','simple','business','team','starter'));
COMMENT ON COLUMN public.shopify_shops.staff_plan IS 'Plan set by Gravity Pants staff for custom-app stores (no Shopify subscription possible). NULL = Free.';
COMMENT ON COLUMN public.shopify_shops.staff_plan_until IS 'When the staff-set plan ends; NULL = no end date.';