ALTER TABLE public.google_ads_connections ADD COLUMN youtube_channel_id text;
ALTER TABLE public.google_ads_assets ADD COLUMN youtube_channel_id text;

CREATE TABLE public.google_ads_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  customer_id text NOT NULL,
  google_campaign_id text,
  campaign_resource text,
  budget_resource text,
  ad_group_resource text,
  ad_resource text,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'PAUSED' CHECK (status IN ('CREATING','PAUSED','ENABLED','FAILED')),
  daily_budget_micros bigint NOT NULL CHECK (daily_budget_micros > 0),
  currency text NOT NULL,
  headline text NOT NULL,
  description text NOT NULL,
  business_name text NOT NULL,
  final_url text NOT NULL,
  country text NOT NULL,
  language text NOT NULL,
  error text,
  error_details text,
  created_by uuid NOT NULL,
  turned_on_by uuid,
  turned_on_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX google_ads_campaigns_ws_idx ON public.google_ads_campaigns (workspace_id, created_at DESC);
CREATE INDEX google_ads_campaigns_project_idx ON public.google_ads_campaigns (project_id);
GRANT SELECT ON public.google_ads_campaigns TO authenticated;
GRANT ALL ON public.google_ads_campaigns TO service_role;
ALTER TABLE public.google_ads_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read google ads campaigns" ON public.google_ads_campaigns FOR SELECT TO authenticated USING (public.is_workspace_member((workspace_id)::text));

CREATE TABLE public.google_ads_daily_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.google_ads_campaigns(id) ON DELETE CASCADE,
  day date NOT NULL,
  impressions bigint NOT NULL DEFAULT 0,
  views bigint NOT NULL DEFAULT 0,
  clicks bigint NOT NULL DEFAULT 0,
  conversions numeric NOT NULL DEFAULT 0,
  cost_micros bigint NOT NULL DEFAULT 0,
  currency text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, day)
);
CREATE INDEX google_ads_daily_metrics_ws_idx ON public.google_ads_daily_metrics (workspace_id, day);
GRANT SELECT ON public.google_ads_daily_metrics TO authenticated;
GRANT ALL ON public.google_ads_daily_metrics TO service_role;
ALTER TABLE public.google_ads_daily_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read google ads daily metrics" ON public.google_ads_daily_metrics FOR SELECT TO authenticated USING (public.is_workspace_member((workspace_id)::text));

CREATE TABLE public.google_ads_purges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  customer_id text,
  reason text NOT NULL CHECK (reason IN ('disconnect','revoked')),
  disconnected_at timestamptz NOT NULL DEFAULT now(),
  purge_after timestamptz NOT NULL,
  done_at timestamptz
);
CREATE INDEX google_ads_purges_due_idx ON public.google_ads_purges (purge_after) WHERE done_at IS NULL;
CREATE INDEX google_ads_purges_ws_idx ON public.google_ads_purges (workspace_id);
GRANT ALL ON public.google_ads_purges TO service_role;
ALTER TABLE public.google_ads_purges ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.google_ads_action_log ADD COLUMN campaign_id uuid;
CREATE INDEX google_ads_action_log_campaign_idx ON public.google_ads_action_log (campaign_id);