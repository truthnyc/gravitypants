CREATE OR REPLACE FUNCTION private.workspace_seats(_ws uuid)
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  select coalesce((select coalesce(cp.seats, p.seats, case when b.plan = 'trial' or b.status in ('trial','trialing') then 2 end)
                     from public.workspace_billing b
                     left join public.plans p on p.id = b.plan
                     left join public.plans cp on cp.id = b.comp_plan and b.comp_until > now()
                    where b.workspace_id = public.billing_source(_ws)), 1)
$function$;