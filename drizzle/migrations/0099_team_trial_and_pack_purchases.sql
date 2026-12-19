CREATE TABLE public.export_pack_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  pack_id text NOT NULL,
  exports integer NOT NULL,
  amount_cents integer NOT NULL,
  checkout_session text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX export_pack_purchases_ws_idx ON public.export_pack_purchases (workspace_id, created_at DESC);
GRANT SELECT ON public.export_pack_purchases TO authenticated;
GRANT ALL ON public.export_pack_purchases TO service_role;
ALTER TABLE public.export_pack_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read pack purchases" ON public.export_pack_purchases FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id::text) OR (select public.is_platform_admin()));

ALTER TABLE public.workspace_billing
  ADD COLUMN team_trial_started_at timestamptz,
  ADD COLUMN team_trial_ends_at timestamptz,
  ADD COLUMN team_trial_converted_at timestamptz,
  ADD COLUMN pack_nudge_dismissed_at timestamptz;

-- Team trial: 14 days, Starter only, 3+ exports, once per workspace (mirrors TEAM_TRIAL in plans-config.ts).
-- Access rides on the staff "free plan" columns (comp_plan/comp_until), which every plan rule already honours;
-- a trial is the comp whose end equals team_trial_ends_at.
CREATE OR REPLACE FUNCTION private.team_trial_state(_ws uuid, _start boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare b public.workspace_billing; src uuid; made int := 0; active boolean; reason text; ends timestamptz;
begin
  if not public.is_workspace_member(_ws::text) then
    return jsonb_build_object('eligible', false, 'reason', 'no_access', 'active', false, 'used', false, 'exports', 0, 'needed', 3, 'days', 14); end if;
  src := public.billing_source(_ws);
  select * into b from public.workspace_billing where workspace_id = src;
  select count(*) into made from public.export_usage where workspace_id in (select public.billing_covered(src));
  active := b.team_trial_ends_at is not null and b.team_trial_ends_at > now() and b.comp_plan = 'team' and b.comp_until = b.team_trial_ends_at;
  reason := case
    when active then 'active'
    when b.team_trial_started_at is not null then 'used'
    when src is distinct from _ws then 'covered'
    when b.workspace_id is null or b.plan not in ('starter','starter_yearly') or b.status = 'past_due'
      or (b.status = 'canceled' and (b.current_period_end is null or b.current_period_end <= now()))
      or (b.comp_plan is not null and b.comp_until > now()) then 'not_starter'
    when made < 3 then 'needs_exports'
    when not exists (select 1 from public.workspaces w where w.id = src and w.owner_id = auth.uid()) then 'not_owner'
    else null end;
  ends := b.team_trial_ends_at;
  if _start and reason is null then
    ends := now() + interval '14 days';
    update public.workspace_billing
       set team_trial_started_at = now(), team_trial_ends_at = ends, comp_plan = 'team', comp_until = ends
     where workspace_id = src and team_trial_started_at is null;
    if not found then reason := 'used'; ends := null;
    else active := true; reason := 'active'; end if;
    return jsonb_build_object('eligible', false, 'started', active, 'reason', reason, 'active', active, 'used', true,
      'ends_at', ends, 'exports', made, 'needed', 3, 'days', 14);
  end if;
  return jsonb_build_object('eligible', reason is null, 'started', false, 'reason', reason, 'active', active,
    'used', b.team_trial_started_at is not null, 'ends_at', ends, 'exports', made, 'needed', 3, 'days', 14);
end $function$;
REVOKE ALL ON FUNCTION private.team_trial_state(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.team_trial_state(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.team_trial_status(_ws uuid) RETURNS jsonb
 LANGUAGE sql SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$ SELECT private.team_trial_state($1, false) $function$;
REVOKE ALL ON FUNCTION public.team_trial_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_trial_status(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.start_team_trial(_ws uuid) RETURNS jsonb
 LANGUAGE sql SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$ SELECT private.team_trial_state($1, true) $function$;
REVOKE ALL ON FUNCTION public.start_team_trial(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_team_trial(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.dismiss_pack_nudge(_ws uuid) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
begin
  if not public.is_workspace_member(_ws::text) then return false; end if;
  update public.workspace_billing set pack_nudge_dismissed_at = now() where workspace_id = public.billing_source(_ws);
  return found;
end $function$;
REVOKE ALL ON FUNCTION private.dismiss_pack_nudge(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.dismiss_pack_nudge(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.dismiss_pack_nudge(_ws uuid) RETURNS boolean
 LANGUAGE sql SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$ SELECT private.dismiss_pack_nudge($1) $function$;
REVOKE ALL ON FUNCTION public.dismiss_pack_nudge(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dismiss_pack_nudge(uuid) TO authenticated;

-- Billing summary: a Team trial keeps showing the Starter subscription the customer pays for, flagged as a trial,
-- so they can still switch to Team; a staff-given free plan keeps replacing the plan as before.
CREATE OR REPLACE FUNCTION private.effective_billing(_ws uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare src uuid; b public.workspace_billing; nm text; j jsonb; trial boolean;
begin
  if not public.is_workspace_member(_ws::text) and not public.has_support_session(_ws::text) and not public.is_platform_admin() then
    return null; end if;
  src := public.billing_source(_ws);
  select * into b from public.workspace_billing where workspace_id = src;
  if b is null then return null; end if;
  select name into nm from public.workspaces where id = src;
  trial := b.team_trial_ends_at is not null and b.team_trial_ends_at > now() and b.comp_plan = 'team' and b.comp_until = b.team_trial_ends_at;
  j := to_jsonb(b) || jsonb_build_object('workspace_id', _ws, 'source_workspace_id', src,
    'source_workspace_name', nm, 'inherited', src is distinct from _ws, 'comp', false, 'team_trial', trial);
  -- A staff-granted free plan works exactly like the full plan until it ends.
  if b.comp_plan is not null and b.comp_until > now() and not trial then
    j := j || jsonb_build_object('paid_plan', b.plan, 'plan', b.comp_plan, 'status', 'active',
      'current_period_end', b.comp_until, 'comp', true);
  end if;
  return j;
end $function$;