ALTER TABLE public.brand_outreach
  ADD COLUMN IF NOT EXISTS opened_at timestamptz,
  ADD COLUMN IF NOT EXISTS open_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS clicked_at timestamptz,
  ADD COLUMN IF NOT EXISTS click_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS replied_at timestamptz,
  ADD COLUMN IF NOT EXISTS replies_checked_at timestamptz;

CREATE OR REPLACE FUNCTION public.record_outreach_event(_id uuid, _kind text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.brand_outreach SET
    opened_at = CASE WHEN _kind = 'open' THEN coalesce(opened_at, now()) ELSE coalesce(opened_at, now()) END,
    open_count = open_count + CASE WHEN _kind = 'open' THEN 1 ELSE 0 END,
    clicked_at = CASE WHEN _kind = 'click' THEN coalesce(clicked_at, now()) ELSE clicked_at END,
    click_count = click_count + CASE WHEN _kind = 'click' THEN 1 ELSE 0 END
  WHERE id = _id AND sent_at IS NOT NULL AND _kind IN ('open','click');
$$;
REVOKE EXECUTE ON FUNCTION public.record_outreach_event(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_outreach_event(uuid, text) TO service_role;