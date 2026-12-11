CREATE OR REPLACE FUNCTION private.effective_billing(_ws uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare src uuid; b public.workspace_billing; nm text; j jsonb;
begin
  if not public.is_workspace_member(_ws::text) and not public.has_support_session(_ws::text) and not public.is_platform_admin() then
    return null; end if;
  src := public.billing_source(_ws);
  select * into b from public.workspace_billing where workspace_id = src;
  if b is null then return null; end if;
  select name into nm from public.workspaces where id = src;
  j := to_jsonb(b) || jsonb_build_object('workspace_id', _ws, 'source_workspace_id', src,
    'source_workspace_name', nm, 'inherited', src is distinct from _ws, 'comp', false);
  -- A staff-granted free plan works exactly like the full plan until it ends.
  if b.comp_plan is not null and b.comp_until > now() then
    j := j || jsonb_build_object('paid_plan', b.plan, 'plan', b.comp_plan, 'status', 'active',
      'current_period_end', b.comp_until, 'comp', true);
  end if;
  return j;
end $function$;

CREATE OR REPLACE FUNCTION public.shopify_billing_source()
 RETURNS trigger LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  IF NEW.linked_user_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM workspace_members m JOIN workspace_billing b ON b.workspace_id = m.workspace_id
    WHERE m.user_id = NEW.linked_user_id
      AND ((b.plan IN ('starter','starter_yearly','simple','simple_yearly','business','business_yearly','team','team_yearly')
            AND b.status IN ('active','trialing','past_due') AND b.stripe_subscription_id IS NOT NULL)
           OR (b.comp_plan IS NOT NULL AND b.comp_until > now()))
  ) THEN
    NEW.billing_source := 'web';
  ELSE
    NEW.billing_source := 'shopify';
  END IF;
  RETURN NEW;
END $function$;