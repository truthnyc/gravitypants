-- App Store ("public" app) stores are billed only by Shopify: their allowance always comes from their own
-- workspace_billing row (mirrored from the Partner API), never from a linked website workspace.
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
  select case
    when exists (select 1 from public.shopify_shops ps where ps.workspace_id = _ws and ps.app = 'public') then _ws
    else coalesce(
      (select pd.workspace_id from paid pd
         join public.shopify_shops s on s.workspace_id = _ws and s.app <> 'public' and s.billing_source = 'web' and s.linked_user_id is not null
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
  end
$function$;

-- An App Store store is never marked as billed through the website.
CREATE OR REPLACE FUNCTION public.shopify_billing_source()
 RETURNS trigger LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at := now();
  IF NEW.app IS DISTINCT FROM 'public' AND NEW.linked_user_id IS NOT NULL AND EXISTS (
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

CREATE OR REPLACE TRIGGER shopify_shops_billing BEFORE INSERT OR UPDATE OF linked_user_id, app ON public.shopify_shops
  FOR EACH ROW EXECUTE FUNCTION public.shopify_billing_source();