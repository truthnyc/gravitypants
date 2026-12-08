CREATE TABLE public.meta_connections (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
  token_enc text NOT NULL,
  meta_user_id text,
  meta_user_name text,
  assets jsonb NOT NULL DEFAULT '{}'::jsonb,
  ad_account_id text,
  ad_account_name text,
  page_id text,
  page_name text,
  instagram_id text,
  instagram_name text,
  pixel_id text,
  connected_by uuid,
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meta_connections_user_idx ON public.meta_connections (meta_user_id);
GRANT ALL ON public.meta_connections TO service_role;
ALTER TABLE public.meta_connections ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER meta_connections_updated BEFORE UPDATE ON public.meta_connections FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();