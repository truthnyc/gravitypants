CREATE TABLE public.reel_draft_usage (
 workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
 draft_day date NOT NULL,
 attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 20),
 PRIMARY KEY (workspace_id, draft_day)
);
GRANT SELECT ON public.reel_draft_usage TO authenticated;
GRANT ALL ON public.reel_draft_usage TO service_role;
ALTER TABLE public.reel_draft_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read draft usage" ON public.reel_draft_usage FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id::text));
CREATE OR REPLACE FUNCTION private.claim_reel_draft(_ws uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE
 day_utc date := (statement_timestamp() AT TIME ZONE 'UTC')::date;
 used integer;
 resets timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authorized'; END IF;
 IF public.is_platform_admin() THEN RETURN jsonb_build_object('allowed', true, 'staff', true); END IF;
 IF NOT public.is_workspace_member(_ws::text) THEN RAISE EXCEPTION 'Not authorized'; END IF;
 resets := (day_utc + 1)::timestamp AT TIME ZONE 'UTC';
 INSERT INTO public.reel_draft_usage AS usage (workspace_id, draft_day, attempts) VALUES (_ws, day_utc, 1)
 ON CONFLICT (workspace_id, draft_day) DO UPDATE SET attempts = usage.attempts + 1 WHERE usage.attempts < 20
 RETURNING attempts INTO used;
 RETURN jsonb_build_object('allowed', used IS NOT NULL, 'attempts', coalesce(used, 20), 'resetsAt', resets);
END $$;
REVOKE ALL ON FUNCTION private.claim_reel_draft(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.claim_reel_draft(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.claim_reel_draft(_ws uuid) RETURNS jsonb
LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog, public, pg_temp AS $$ SELECT private.claim_reel_draft($1) $$;
REVOKE ALL ON FUNCTION public.claim_reel_draft(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_reel_draft(uuid) TO authenticated;
COMMENT ON TABLE public.reel_draft_usage IS 'Server claimed drafting attempts per UTC day. Never refunded on cancellation or error.';