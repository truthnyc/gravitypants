CREATE TABLE public.shopify_compliance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_id text NOT NULL UNIQUE,
  topic text NOT NULL,
  app text NOT NULL CHECK (app IN ('public','custom')),
  shop_domain text NOT NULL,
  shop_id text,
  data_request_id text,
  customer_id text,
  status text NOT NULL CHECK (status IN ('nothing_stored','erased','held','other_app','uninstalled','unknown_shop')),
  detail text,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shopify_compliance_requests_shop_idx ON public.shopify_compliance_requests (shop_domain, received_at DESC);
GRANT ALL ON public.shopify_compliance_requests TO service_role;
ALTER TABLE public.shopify_compliance_requests ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.shopify_compliance_requests IS 'Log of Shopify compliance and uninstall webhooks. Service role only (no policies), like shopify_shops. Never holds shopper emails or phone numbers.';