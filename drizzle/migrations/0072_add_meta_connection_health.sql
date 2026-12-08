ALTER TABLE public.meta_connections
  ADD COLUMN status text NOT NULL DEFAULT 'active',
  ADD COLUMN client_business_id text,
  ADD COLUMN permissions jsonb,
  ADD COLUMN health_checked_at timestamptz;

ALTER TABLE public.meta_connections
  ADD CONSTRAINT meta_connections_status_check CHECK (status IN ('active', 'error'));

COMMENT ON COLUMN public.meta_connections.permissions IS 'Granted permission names/statuses from Meta; null until a health lookup succeeds.';
COMMENT ON COLUMN public.meta_connections.health_checked_at IS 'Last attempted health lookup; missing optional fields are retried on a later check.';