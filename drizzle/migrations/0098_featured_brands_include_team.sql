CREATE OR REPLACE FUNCTION public.featured_plans()
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ select array['business','business_yearly','team','team_yearly'] $function$;