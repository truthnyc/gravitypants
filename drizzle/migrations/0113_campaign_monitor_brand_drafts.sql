CREATE TABLE public.campaign_monitor_connections (
 workspace_id uuid PRIMARY KEY REFERENCES public.workspaces(id) ON DELETE CASCADE,
 api_key_enc text NOT NULL,
 account_name text,
 connected_by uuid NOT NULL,
 connected_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.campaign_monitor_connections TO service_role;
REVOKE ALL ON public.campaign_monitor_connections FROM anon, authenticated;
ALTER TABLE public.campaign_monitor_connections ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.campaign_monitor_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
 project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
 created_by uuid NOT NULL,
 file_name text NOT NULL,
 client_id text NOT NULL,
 client_name text NOT NULL,
 list_id text NOT NULL,
 list_name text NOT NULL,
 input jsonb NOT NULL,
 html text NOT NULL,
 connection_at timestamptz NOT NULL,
 token_hash text,
 status text NOT NULL DEFAULT 'review' CHECK (status IN ('review','creating','created','failed','unknown')),
 campaign_id text,
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaign_monitor_drafts_workspace_idx ON public.campaign_monitor_drafts(workspace_id);
CREATE INDEX campaign_monitor_drafts_project_idx ON public.campaign_monitor_drafts(project_id, created_at DESC);
GRANT ALL ON public.campaign_monitor_drafts TO service_role;
REVOKE ALL ON public.campaign_monitor_drafts FROM anon, authenticated;
ALTER TABLE public.campaign_monitor_drafts ENABLE ROW LEVEL SECURITY;