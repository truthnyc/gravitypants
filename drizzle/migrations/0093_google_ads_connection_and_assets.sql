CREATE TABLE public.google_ads_connections (
  workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
  token_enc text NOT NULL,
  google_email text,
  accounts jsonb NOT NULL DEFAULT '[]'::jsonb,
  customer_id text,
  customer_name text,
  login_customer_id text,
  currency text,
  time_zone text,
  status text NOT NULL DEFAULT 'active',
  connected_by uuid,
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.google_ads_connections TO service_role;
ALTER TABLE public.google_ads_connections ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.google_ads_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  customer_id text NOT NULL,
  file_path text NOT NULL,
  file_name text NOT NULL,
  format text,
  bytes bigint NOT NULL DEFAULT 0,
  title text NOT NULL,
  final_url text,
  state text NOT NULL DEFAULT 'uploading',
  upload_url text,
  upload_resource text,
  youtube_video_id text,
  asset_resource text,
  error text,
  error_details text,
  attempts integer NOT NULL DEFAULT 0,
  run_after timestamptz NOT NULL DEFAULT now(),
  sent_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, customer_id, file_path)
);
CREATE INDEX google_ads_assets_project_idx ON public.google_ads_assets (project_id, created_at DESC);
CREATE INDEX google_ads_assets_processing_idx ON public.google_ads_assets (run_after) WHERE state = 'processing';
GRANT SELECT (id, workspace_id, project_id, customer_id, file_path, file_name, format, bytes, title, final_url, state, youtube_video_id, asset_resource, error, error_details, sent_by, created_at, updated_at) ON public.google_ads_assets TO authenticated;
GRANT ALL ON public.google_ads_assets TO service_role;
ALTER TABLE public.google_ads_assets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read google ads assets" ON public.google_ads_assets FOR SELECT TO authenticated USING (public.is_workspace_member((workspace_id)::text));

CREATE TABLE public.google_ads_action_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid,
  action text NOT NULL,
  asset_id uuid,
  request jsonb,
  response jsonb,
  success boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX google_ads_action_log_ws_idx ON public.google_ads_action_log (workspace_id, created_at DESC);
GRANT SELECT ON public.google_ads_action_log TO authenticated;
GRANT ALL ON public.google_ads_action_log TO service_role;
ALTER TABLE public.google_ads_action_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read google ads action log" ON public.google_ads_action_log FOR SELECT TO authenticated USING (public.is_workspace_member((workspace_id)::text));