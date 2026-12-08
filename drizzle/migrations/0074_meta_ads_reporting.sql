CREATE TABLE public.meta_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  reel_id uuid,
  level text NOT NULL CHECK (level IN ('campaign','adset','ad','creative','video')),
  meta_id text NOT NULL,
  parent_meta_id text,
  name text,
  status text,
  effective_status text,
  daily_budget_cents bigint,
  end_time timestamptz,
  raw jsonb NOT NULL DEFAULT '{}'::jsonb,
  synced_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, level, meta_id)
);
GRANT SELECT ON public.meta_objects TO authenticated;
GRANT ALL ON public.meta_objects TO service_role;
ALTER TABLE public.meta_objects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read meta objects" ON public.meta_objects FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id::text));

CREATE TABLE public.meta_insights_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  ad_account_id text NOT NULL,
  campaign_id text,
  adset_id text,
  ad_id text NOT NULL,
  date date NOT NULL,
  spend numeric(14,2) NOT NULL DEFAULT 0,
  impressions bigint NOT NULL DEFAULT 0,
  reach bigint NOT NULL DEFAULT 0,
  clicks bigint NOT NULL DEFAULT 0,
  landing_page_views bigint NOT NULL DEFAULT 0,
  purchases numeric(14,2) NOT NULL DEFAULT 0,
  purchase_value numeric(14,2) NOT NULL DEFAULT 0,
  currency text,
  synced_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, ad_id, date)
);
CREATE INDEX meta_insights_daily_ws_date ON public.meta_insights_daily (workspace_id, date);
GRANT SELECT ON public.meta_insights_daily TO authenticated;
GRANT ALL ON public.meta_insights_daily TO service_role;
ALTER TABLE public.meta_insights_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read meta insights" ON public.meta_insights_daily FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id::text));

CREATE TABLE public.meta_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  job_type text NOT NULL CHECK (job_type IN ('import','insights_sync','publish')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
  attempts int NOT NULL DEFAULT 0,
  run_after timestamptz NOT NULL DEFAULT now(),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meta_jobs_queue ON public.meta_jobs (status, run_after);
CREATE INDEX meta_jobs_ws ON public.meta_jobs (workspace_id, job_type, status);
GRANT SELECT ON public.meta_jobs TO authenticated;
GRANT ALL ON public.meta_jobs TO service_role;
ALTER TABLE public.meta_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read meta jobs" ON public.meta_jobs FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id::text));

CREATE TABLE public.meta_action_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  user_id uuid,
  action text NOT NULL,
  meta_object_id text,
  request jsonb,
  response jsonb,
  success boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX meta_action_log_ws ON public.meta_action_log (workspace_id, created_at DESC);
GRANT SELECT ON public.meta_action_log TO authenticated;
GRANT ALL ON public.meta_action_log TO service_role;
ALTER TABLE public.meta_action_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read meta action log" ON public.meta_action_log FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id::text));

-- Worker claim: atomically takes due jobs without double-processing.
CREATE OR REPLACE FUNCTION public.claim_meta_jobs(_limit int DEFAULT 3)
RETURNS SETOF public.meta_jobs
LANGUAGE sql
SET search_path = public
AS $$
  UPDATE public.meta_jobs j
     SET status = 'running', attempts = j.attempts + 1, updated_at = now()
   WHERE j.id IN (
     SELECT id FROM public.meta_jobs
      WHERE (status = 'queued' AND run_after <= now())
         OR (status = 'running' AND updated_at < now() - interval '15 minutes')
      ORDER BY run_after
      LIMIT _limit
      FOR UPDATE SKIP LOCKED)
  RETURNING j.*;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_meta_jobs(int) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_meta_jobs(int) TO service_role;