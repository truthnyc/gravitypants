CREATE TABLE public.meta_deletion_requests (
  code uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid,
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.meta_deletion_requests TO service_role;
ALTER TABLE public.meta_deletion_requests ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.complete_meta_deletion(_user_id text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE _workspace uuid;
DECLARE _code uuid;
BEGIN
  IF current_user <> 'service_role' THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _user_id IS NULL OR char_length(_user_id) < 1 OR char_length(_user_id) > 100 THEN RAISE EXCEPTION 'Invalid Meta user'; END IF;
  SELECT min(workspace_id) INTO _workspace FROM public.meta_connections WHERE meta_user_id = _user_id;
  DELETE FROM public.meta_connections WHERE meta_user_id = _user_id;
  INSERT INTO public.meta_deletion_requests (workspace_id) VALUES (_workspace) RETURNING code INTO _code;
  RETURN _code;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_meta_deletion(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_meta_deletion(text) TO service_role;