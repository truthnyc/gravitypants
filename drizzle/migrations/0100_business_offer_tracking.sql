ALTER TABLE public.workspace_billing
  ADD COLUMN business_offer_sent_at timestamptz,
  ADD COLUMN business_offer_choice text,
  ADD COLUMN business_offer_chosen_at timestamptz,
  ADD COLUMN business_banner_dismissed_at timestamptz;

CREATE OR REPLACE FUNCTION public.business_offer_choice_check() RETURNS trigger
 LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
begin
  if new.business_offer_choice is not null and new.business_offer_choice not in ('team', 'starter') then
    raise exception 'business_offer_choice must be team or starter';
  end if;
  return new;
end $function$;
REVOKE ALL ON FUNCTION public.business_offer_choice_check() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER business_offer_choice_check BEFORE INSERT OR UPDATE OF business_offer_choice ON public.workspace_billing
  FOR EACH ROW EXECUTE FUNCTION public.business_offer_choice_check();

CREATE OR REPLACE FUNCTION private.dismiss_business_banner(_ws uuid) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
begin
  if not public.is_workspace_admin(_ws::text) then return false; end if;
  update public.workspace_billing set business_banner_dismissed_at = now() where workspace_id = public.billing_source(_ws);
  return found;
end $function$;
REVOKE ALL ON FUNCTION private.dismiss_business_banner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.dismiss_business_banner(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.dismiss_business_banner(_ws uuid) RETURNS boolean
 LANGUAGE sql SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$ SELECT private.dismiss_business_banner($1) $function$;
REVOKE ALL ON FUNCTION public.dismiss_business_banner(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.dismiss_business_banner(uuid) TO authenticated;