CREATE OR REPLACE FUNCTION private.billing_source_core(_ws uuid)
 RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  with paid as (
    select b.workspace_id, w.owner_id, b.plan, b.comp_plan,
           coalesce(nullif(b.comp_plan, ''), b.plan) as eff_plan,
           coalesce(p.seats, 1) as seats, coalesce(p.amount_cents, 0) as amount_cents
      from public.workspace_billing b
      join public.workspaces w on w.id = b.workspace_id
      left join public.plans p on p.id = coalesce(nullif(b.comp_plan, ''), b.plan)
     where (b.comp_plan is not null and b.comp_until > now())
        or (b.plan in ('starter','starter_yearly','simple','simple_yearly','business','business_yearly','team','team_yearly')
            and (b.status <> 'canceled' or b.current_period_end > now()))
  )
  select coalesce(
    (select pd.workspace_id from paid pd
       join public.shopify_shops s on s.workspace_id = _ws and s.billing_source = 'web' and s.linked_user_id is not null
       join public.workspace_members m on m.workspace_id = pd.workspace_id and m.user_id = s.linked_user_id
      where pd.workspace_id <> _ws
      order by pd.seats desc, pd.amount_cents desc limit 1),
    (select workspace_id from paid where workspace_id = _ws),
    (select workspace_id from paid
      where owner_id is not null
        and owner_id = (select owner_id from public.workspaces where id = _ws)
      order by seats desc, amount_cents desc limit 1),
    (select pd.workspace_id from paid pd
       join public.workspace_members m on m.workspace_id = pd.workspace_id
      where pd.eff_plan in ('team','team_yearly')
        and m.user_id = (select owner_id from public.workspaces where id = _ws)
      order by pd.seats desc, pd.amount_cents desc limit 1),
    _ws)
$function$;
REVOKE EXECUTE ON FUNCTION private.billing_source_core(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.billing_source(_ws uuid)
 RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select case
    when auth.uid() is null or public.is_workspace_member(_ws::text) or public.is_platform_admin()
      then private.billing_source_core(_ws)
    else _ws
  end
$function$;

CREATE OR REPLACE FUNCTION private.brand_visible(_brand uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  select coalesce(d.status = 'live' and (d.is_editorial or public.directory_effective_plan(d.workspace_id) is not null
    or exists (select 1 from public.workspace_billing b where b.workspace_id = private.billing_source_core(d.workspace_id) and b.plan = 'trial' and b.status = 'trialing')
    or (d.plan_ended_at is not null and d.plan_ended_at > now() - interval '30 days')), false)
  from public.directory_brands d where d.id = _brand
$function$;

DROP POLICY IF EXISTS "Members add slug history" ON public.directory_slug_history;