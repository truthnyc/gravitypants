ALTER TABLE public.brand_outreach
  ADD COLUMN IF NOT EXISTS invite_token text DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  ADD COLUMN IF NOT EXISTS link_clicked_at timestamptz,
  ADD COLUMN IF NOT EXISTS applied_at timestamptz;
UPDATE public.brand_outreach SET invite_token = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') WHERE invite_token IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS brand_outreach_invite_token_key ON public.brand_outreach (invite_token);
ALTER TABLE public.brand_requests ADD COLUMN IF NOT EXISTS outreach_id uuid REFERENCES public.brand_outreach(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.consume_invite_check_limit(_visitor_hash text)
RETURNS boolean LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE n integer;
BEGIN
 IF _visitor_hash !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'Invalid visitor'; END IF;
 INSERT INTO public.brand_request_limits(visitor_hash) VALUES (_visitor_hash)
 ON CONFLICT(visitor_hash) DO UPDATE SET attempts=CASE WHEN brand_request_limits.window_started_at <= now()-interval '1 hour' THEN 1 ELSE brand_request_limits.attempts+1 END,
 window_started_at=CASE WHEN brand_request_limits.window_started_at <= now()-interval '1 hour' THEN now() ELSE brand_request_limits.window_started_at END, updated_at=now()
 RETURNING attempts INTO n;
 RETURN n <= 20;
END $$;
REVOKE EXECUTE ON FUNCTION public.consume_invite_check_limit(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_invite_check_limit(text) TO service_role;