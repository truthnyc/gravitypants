CREATE OR REPLACE FUNCTION private.is_workspace_owner(_ws text) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.workspace_members
    where workspace_id::text = _ws and user_id = auth.uid() and role = 'owner'
  )
$function$;
REVOKE ALL ON FUNCTION private.is_workspace_owner(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_workspace_owner(text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_workspace_owner(_ws text) RETURNS boolean
 LANGUAGE plpgsql STABLE
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$BEGIN  RETURN private.is_workspace_owner($1); END$function$;
REVOKE ALL ON FUNCTION public.is_workspace_owner(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_workspace_owner(text) TO anon, authenticated, service_role;

-- Only an owner may create, change or remove an owner membership; admins keep managing admins and editors.
ALTER POLICY "Admins update member roles" ON public.workspace_members
  USING (public.is_workspace_admin(workspace_id::text) AND (role <> 'owner' OR public.is_workspace_owner(workspace_id::text)))
  WITH CHECK (public.is_workspace_admin(workspace_id::text) AND (role <> 'owner' OR public.is_workspace_owner(workspace_id::text)));
ALTER POLICY "Admins remove members" ON public.workspace_members
  USING (public.is_workspace_admin(workspace_id::text) AND (role <> 'owner' OR public.is_workspace_owner(workspace_id::text)));
ALTER POLICY "Admins add members" ON public.workspace_members
  WITH CHECK (public.is_workspace_admin(workspace_id::text) AND (role <> 'owner' OR public.is_workspace_owner(workspace_id::text)));

-- Like totals only for targets the public can currently see.
CREATE OR REPLACE FUNCTION public.directory_like_counts(_ids uuid[])
 RETURNS TABLE(target_id uuid, likes bigint)
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH visible AS (
    SELECT b.id FROM public.directory_brands b WHERE b.id = ANY(_ids) AND private.brand_visible(b.id)
    UNION
    SELECT r.id FROM public.directory_reels r WHERE r.id = ANY(_ids) AND r.status = 'live' AND private.brand_visible(r.brand_id)
    UNION
    SELECT s.id FROM public.site_reels s WHERE s.id = ANY(_ids) AND s.published
  )
  SELECT l.target_id, count(*) FROM public.directory_likes l
  WHERE l.target_id IN (SELECT id FROM visible) GROUP BY l.target_id
$function$;