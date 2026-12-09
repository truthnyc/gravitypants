CREATE OR REPLACE FUNCTION public.guard_brand_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.is_platform_admin() THEN
  NEW.first_approved_at := OLD.first_approved_at;
  NEW.affiliated := OLD.affiliated;
  NEW.is_editorial := OLD.is_editorial;
  NEW.workspace_id := OLD.workspace_id;
  NEW.status := OLD.status;
  NEW.plan_ended_at := OLD.plan_ended_at;
 END IF;
 RETURN NEW;
END $function$;