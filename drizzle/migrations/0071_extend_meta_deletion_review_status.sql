ALTER TABLE public.meta_deletion_requests ADD COLUMN confirmation_code text, ADD COLUMN meta_user_id text, ADD COLUMN status text NOT NULL DEFAULT 'completed';
UPDATE public.meta_deletion_requests SET confirmation_code = code::text WHERE confirmation_code IS NULL;
CREATE UNIQUE INDEX meta_deletion_requests_confirmation_code_key ON public.meta_deletion_requests (confirmation_code);
REVOKE ALL ON public.meta_deletion_requests FROM anon, authenticated;
GRANT ALL ON public.meta_deletion_requests TO service_role;
ALTER TABLE public.meta_deletion_requests ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.complete_meta_deletion(_user_id text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
DECLARE _workspace uuid;
DECLARE _code uuid := gen_random_uuid();
BEGIN
  IF current_user <> 'service_role' THEN RAISE EXCEPTION 'Not authorized'; END IF;
  IF _user_id IS NULL OR char_length(_user_id) < 1 OR char_length(_user_id) > 100 THEN RAISE EXCEPTION 'Invalid Meta user'; END IF;
  SELECT workspace_id INTO _workspace FROM public.meta_connections WHERE meta_user_id = _user_id ORDER BY workspace_id LIMIT 1;
  DELETE FROM public.meta_connections WHERE meta_user_id = _user_id;
  INSERT INTO public.meta_deletion_requests (code, confirmation_code, workspace_id, meta_user_id, status, requested_at, completed_at)
  VALUES (_code, _code::text, _workspace, _user_id, 'completed', now(), now());
  RETURN _code;
END;
$$;
REVOKE ALL ON FUNCTION public.complete_meta_deletion(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_meta_deletion(text) TO service_role;