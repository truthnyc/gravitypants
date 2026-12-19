ALTER TABLE public.google_ads_campaigns DROP CONSTRAINT google_ads_campaigns_status_check;
ALTER TABLE public.google_ads_campaigns ADD CONSTRAINT google_ads_campaigns_status_check CHECK (status IN ('CREATING','PAUSED','ENABLED','REMOVED','FAILED'));

CREATE VIEW public.google_ads_campaign_totals WITH (security_invoker = true) AS
SELECT campaign_id, workspace_id,
  sum(impressions)::bigint AS impressions, sum(views)::bigint AS views, sum(clicks)::bigint AS clicks,
  sum(conversions) AS conversions, sum(cost_micros)::bigint AS cost_micros,
  max(currency) AS currency, min(day) AS first_day, max(day) AS last_day, max(updated_at) AS updated_at
FROM public.google_ads_daily_metrics
GROUP BY campaign_id, workspace_id;
GRANT SELECT ON public.google_ads_campaign_totals TO authenticated;
GRANT SELECT ON public.google_ads_campaign_totals TO service_role;