CREATE TABLE public.plan_limits (
  tier text PRIMARY KEY,
  seats integer NOT NULL,
  exports integer NOT NULL,
  exports_lifetime boolean NOT NULL DEFAULT false,
  clean_exports integer,
  storage_gb integer NOT NULL,
  link_drafts integer,
  link_drafts_lifetime boolean NOT NULL DEFAULT false,
  ai_copy boolean NOT NULL,
  creative_brief boolean NOT NULL,
  named_kits integer,
  shared_kits boolean NOT NULL,
  shared_templates boolean NOT NULL,
  html5 boolean NOT NULL,
  insights boolean NOT NULL,
  integrations boolean NOT NULL,
  priority_support boolean NOT NULL
);
COMMENT ON TABLE public.plan_limits IS 'Mirror of PLAN_LIMITS in src/lib/stillframe/plans-config.ts; null means unlimited. Checked by scripts/billing-check.ts.';
GRANT SELECT ON public.plan_limits TO anon, authenticated;
GRANT ALL ON public.plan_limits TO service_role;
ALTER TABLE public.plan_limits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads plan limits" ON public.plan_limits FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.plan_limits (tier, seats, exports, exports_lifetime, clean_exports, storage_gb, link_drafts, link_drafts_lifetime, ai_copy, creative_brief, named_kits, shared_kits, shared_templates, html5, insights, integrations, priority_support) VALUES
  ('free',     1,   6, true,  1,    1,  1,    true,  false, false, 0,    false, false, false, false, false, false),
  ('starter',  1,  10, false, NULL, 10, 20,   false, true,  true,  1,    false, false, false, true,  false, false),
  ('team',     5, 150, false, NULL, 50, NULL, false, true,  true,  NULL, true,  true,  true,  true,  true,  true),
  ('business', 1,  30, false, NULL, 20, NULL, false, true,  true,  NULL, false, false, true,  true,  false, false),
  ('simple',   1,  10, false, NULL, 5,  NULL, false, true,  true,  NULL, false, false, false, false, false, false);

UPDATE public.plans SET monthly_exports = 10 WHERE id IN ('starter', 'starter_yearly');

ALTER TABLE public.workspace_billing ADD COLUMN extra_seats integer NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.workspace_billing.extra_seats IS 'Extra Team seats paid for; written only by the payments webhook.';

-- Plan family a workspace runs on: free, starter, simple, business or team.
CREATE OR REPLACE FUNCTION private.workspace_tier(_ws uuid) RETURNS text
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  select case
    when exists (select 1 from public.workspaces w where w.id = _ws and w.owner_id is not null and public.has_role(w.owner_id, 'admin')) then 'team'
    else coalesce((
      select case
        when b.comp_plan is not null and b.comp_until > now() then regexp_replace(b.comp_plan, '_yearly$', '')
        when b.plan in ('trial', 'none') then 'free'
        when b.status <> 'canceled' or b.current_period_end > now() then regexp_replace(b.plan, '_yearly$', '')
        else 'free' end
      from public.workspace_billing b where b.workspace_id = public.billing_source(_ws)), 'free')
  end
$function$;
REVOKE ALL ON FUNCTION private.workspace_tier(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.workspace_tier(uuid) TO authenticated, service_role;

-- Seats: the plan's seats plus any extra Team seats.
CREATE OR REPLACE FUNCTION private.workspace_seats(_ws uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  select coalesce((select coalesce(cp.seats, p.seats, case when b.plan = 'trial' or b.status in ('trial','trialing') then (select seats from public.plan_limits where tier = 'free') end)
                          + case when coalesce(cp.id, b.plan) in ('team','team_yearly') then coalesce(b.extra_seats, 0) else 0 end
                     from public.workspace_billing b
                     left join public.plans p on p.id = b.plan
                     left join public.plans cp on cp.id = b.comp_plan and b.comp_until > now()
                    where b.workspace_id = public.billing_source(_ws)), 1)
$function$;

-- Named brand kits: count limit per plan, on create only.
CREATE OR REPLACE FUNCTION public.brand_kit_limit_check() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare lim int; n int; owner uuid;
begin
  if coalesce(auth.role(), '') = 'service_role' or public.is_platform_admin() or public.has_support_session(new.workspace_id::text) then return new; end if;
  select named_kits into lim from public.plan_limits where tier = private.workspace_tier(new.workspace_id);
  if lim is null then return new; end if;
  select owner_id into owner from public.workspaces where id = new.workspace_id;
  select count(*) into n from public.brand_kits k
   where k.workspace_id = new.workspace_id
      or (owner is not null and k.workspace_id in (select w.id from public.workspaces w where w.owner_id = owner));
  if n >= lim then raise exception 'Brand kit limit reached'; end if;
  return new;
end $function$;
REVOKE ALL ON FUNCTION public.brand_kit_limit_check() FROM PUBLIC, anon;
CREATE TRIGGER brand_kit_limit BEFORE INSERT ON public.brand_kits FOR EACH ROW EXECUTE FUNCTION public.brand_kit_limit_check();

-- Product-link drafts.
CREATE TABLE public.link_draft_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX link_draft_usage_ws_created_idx ON public.link_draft_usage (workspace_id, created_at);
GRANT SELECT ON public.link_draft_usage TO authenticated;
GRANT ALL ON public.link_draft_usage TO service_role;
ALTER TABLE public.link_draft_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read link draft usage" ON public.link_draft_usage FOR SELECT TO authenticated USING (public.is_workspace_member(workspace_id::text));

CREATE OR REPLACE FUNCTION private.link_draft_allowance(_ws uuid, _claim boolean) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare t text; lim int; life boolean; src uuid; since timestamptz; resets timestamptz; used int; new_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authorized'; end if;
  if public.is_platform_admin() then return jsonb_build_object('allowed', true, 'staff', true); end if;
  if not public.is_workspace_member(_ws::text) then raise exception 'Not authorized'; end if;
  t := private.workspace_tier(_ws);
  select link_drafts, link_drafts_lifetime into lim, life from public.plan_limits where tier = t;
  if lim is null then return jsonb_build_object('allowed', true, 'tier', t, 'limit', null); end if;
  src := public.billing_source(_ws);
  if _claim then perform pg_advisory_xact_lock(hashtextextended('link_draft:' || src::text, 0)); end if;
  if life then
    since := '-infinity';
  else
    select greatest(coalesce(b.current_period_start, now() - interval '1 month'), now() - interval '1 month'), b.current_period_end
      into since, resets from public.workspace_billing b where b.workspace_id = src;
    since := coalesce(since, now() - interval '1 month');
  end if;
  select count(*) into used from public.link_draft_usage u
   where u.workspace_id in (select public.billing_covered(src)) and u.created_at >= since;
  if used >= lim then
    return jsonb_build_object('allowed', false, 'tier', t, 'used', used, 'limit', lim, 'lifetime', life, 'resetsAt', resets);
  end if;
  if _claim then
    insert into public.link_draft_usage (workspace_id, user_id) values (_ws, auth.uid()) returning id into new_id;
    used := used + 1;
  end if;
  return jsonb_build_object('allowed', true, 'tier', t, 'used', used, 'limit', lim, 'lifetime', life, 'resetsAt', resets, 'id', new_id);
end $function$;
REVOKE ALL ON FUNCTION private.link_draft_allowance(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.link_draft_allowance(uuid, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.claim_link_draft(_ws uuid) RETURNS jsonb
 LANGUAGE sql SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$ SELECT private.link_draft_allowance($1, true) $function$;
REVOKE ALL ON FUNCTION public.claim_link_draft(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_link_draft(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.link_draft_status(_ws uuid) RETURNS jsonb
 LANGUAGE sql SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$ SELECT private.link_draft_allowance($1, false) $function$;
REVOKE ALL ON FUNCTION public.link_draft_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_draft_status(uuid) TO authenticated;

-- Free export rules now come from plan_limits.
CREATE OR REPLACE FUNCTION private.export_status(_ws uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare b public.workspace_billing; w public.workspaces; src uuid; lim int; used int := 0; since timestamptz; eff text; rc int; ok boolean; free_lim int; free_clean int;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_workspace_member(_ws::text) and not public.has_support_session(_ws::text) then
    return jsonb_build_object('allowed', false, 'reason', 'no_access'); end if;
  select * into w from public.workspaces where id = _ws;
  if w.suspended_at is not null then return jsonb_build_object('allowed', false, 'reason', 'suspended'); end if;
  if w.owner_id is not null and public.has_role(w.owner_id, 'admin') then
    return jsonb_build_object('allowed', true, 'reason', null, 'staff', true,
      'extras', coalesce((select extra_exports from public.workspace_billing where workspace_id = public.billing_source(_ws)), 0)); end if;
  src := public.billing_source(_ws);
  select * into b from public.workspace_billing where workspace_id = src;
  rc := coalesce(b.referral_credits, 0);
  if b.comp_plan is not null and b.comp_until > now() then
    eff := b.comp_plan;
  else
    if b.workspace_id is null or b.plan in ('trial','none') then
      if b.workspace_id is not null and b.plan = 'trial' and b.status = 'trialing' then
        select exports, coalesce(clean_exports, 0) into free_lim, free_clean from public.plan_limits where tier = 'free';
        free_lim := coalesce(free_lim, 6); free_clean := coalesce(free_clean, 1);
        select count(*) into used from public.export_usage where workspace_id in (select public.billing_covered(src));
        ok := used < free_lim or b.extra_exports > 0 or rc > 0;
        return jsonb_build_object('allowed', ok, 'reason', case when ok then null else 'limit_reached' end,
          'used', used, 'limit', free_lim, 'trial', true, 'watermark', used >= free_clean and b.extra_exports <= 0 and rc <= 0,
          'clean_left', greatest(free_clean - used, 0) + rc, 'extras', b.extra_exports, 'referral_credits', rc);
      end if;
      if b.workspace_id is not null and (b.extra_exports > 0 or rc > 0) then
        return jsonb_build_object('allowed', true, 'reason', null, 'extras', b.extra_exports, 'referral_credits', rc); end if;
      return jsonb_build_object('allowed', false, 'reason', 'no_plan'); end if;
    if b.status = 'past_due' then return jsonb_build_object('allowed', false, 'reason', 'payment_problem'); end if;
    if b.status = 'canceled' and (b.current_period_end is null or b.current_period_end < now()) then
      if b.extra_exports > 0 or rc > 0 then return jsonb_build_object('allowed', true, 'reason', null, 'extras', b.extra_exports, 'referral_credits', rc); end if;
      return jsonb_build_object('allowed', false, 'reason', 'no_plan'); end if;
    eff := b.plan;
  end if;
  select monthly_exports into lim from public.plans where id = eff;
  if eff in ('business','business_yearly') and b.grandfathered_exports is not null then lim := b.grandfathered_exports; end if;
  if lim is null then return jsonb_build_object('allowed', true, 'reason', null, 'extras', b.extra_exports, 'referral_credits', rc); end if;
  since := greatest(coalesce(b.current_period_start, now() - interval '1 month'), now() - interval '1 month');
  select count(*) into used from public.export_usage where workspace_id in (select public.billing_covered(src)) and created_at >= since;
  ok := used < lim or b.extra_exports > 0 or rc > 0;
  return jsonb_build_object('allowed', ok, 'reason', case when ok then null else 'limit_reached' end,
    'used', used, 'limit', lim, 'resets_at', b.current_period_end, 'extras', b.extra_exports, 'referral_credits', rc);
end $function$;

CREATE OR REPLACE FUNCTION private.record_export(_ws uuid, _project uuid, _stamp text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
declare st jsonb; used int; lim int; rc int; src uuid; owner uuid; ref text; referrer uuid; target uuid; free_clean int;
begin
  if exists (select 1 from public.export_usage where workspace_id = _ws and stamp = _stamp) then return true; end if;
  st := public.export_status(_ws);
  if not coalesce((st ->> 'allowed')::boolean, false) then return false; end if;
  insert into public.export_usage (workspace_id, project_id, stamp, watermarked)
    values (_ws, _project, _stamp, coalesce((st ->> 'watermark')::boolean, false));
  src := public.billing_source(_ws);
  used := coalesce((st ->> 'used')::int, 0);
  lim := (st ->> 'limit')::int;
  rc := coalesce((st ->> 'referral_credits')::int, 0);
  free_clean := coalesce((select clean_exports from public.plan_limits where tier = 'free'), 1);
  if coalesce((st ->> 'trial')::boolean, false) and used >= free_clean and rc > 0 then
    -- Referral credit turns a watermarked Free export into a clean one.
    update public.workspace_billing set referral_credits = referral_credits - 1 where workspace_id = src and referral_credits > 0;
  elsif lim is null or used >= lim then
    if rc > 0 then
      update public.workspace_billing set referral_credits = referral_credits - 1 where workspace_id = src and referral_credits > 0;
    elsif lim is not null then
      update public.workspace_billing set extra_exports = greatest(extra_exports - 1, 0) where workspace_id = src and extra_exports > 0;
    end if;
  end if;

  -- First export by a referred person earns their referrer one clean export.
  select owner_id into owner from public.workspaces where id = _ws;
  if owner is not null and not exists (select 1 from public.referrals where referred_user_id = owner)
     and (select count(*) from public.export_usage u join public.workspaces w on w.id = u.workspace_id where w.owner_id = owner) = 1 then
    select signup_ref into ref from public.profiles where user_id = owner;
    if ref like 'r-%' then
      select user_id into referrer from public.profiles where referral_code = substr(ref, 3);
      if referrer is not null and referrer <> owner then
        select id into target from public.workspaces where owner_id = referrer order by created_at limit 1;
        insert into public.referrals (referred_user_id, referrer_user_id, credited_workspace_id) values (owner, referrer, target)
          on conflict do nothing;
        if found and target is not null then
          update public.workspace_billing set referral_credits = referral_credits + 1 where workspace_id = target;
        end if;
      end if;
    end if;
  end if;
  return true;
end $function$;