CREATE OR REPLACE FUNCTION public.admin_delete_draft_brand(_brand uuid, _admin uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE b public.directory_brands; ids uuid[];
BEGIN
 IF current_user <> 'service_role' OR NOT public.has_role(_admin, 'admin') THEN RAISE EXCEPTION 'Not authorized'; END IF;
 SELECT * INTO b FROM public.directory_brands WHERE id = _brand FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 IF b.status <> 'draft' THEN RAISE EXCEPTION 'Only draft brand pages can be deleted.'; END IF;
 PERFORM id FROM public.directory_reels WHERE brand_id = _brand FOR UPDATE;
 PERFORM id FROM public.site_reels WHERE brand_id = _brand FOR UPDATE;
 IF EXISTS (SELECT 1 FROM public.directory_reels WHERE brand_id = _brand AND (status = 'live' OR in_showcase)) THEN RAISE EXCEPTION 'This brand has live reels. Move them to another brand before deleting this draft.'; END IF;
 IF EXISTS (SELECT 1 FROM public.permission_log WHERE brand_id = _brand) THEN RAISE EXCEPTION 'This brand has recorded sharing permissions and cannot be deleted.'; END IF;
 SELECT coalesce(array_agg(id), '{}'::uuid[]) INTO ids FROM public.directory_reels WHERE brand_id = _brand;
 DELETE FROM public.directory_featured_reels WHERE kind = 'directory' AND reel_id = ANY(ids);
 DELETE FROM public.directory_likes WHERE target_type = 'directory' AND target_id = ANY(ids);
 UPDATE public.site_reels SET brand_id = NULL WHERE brand_id = _brand;
 UPDATE public.brand_requests SET created_brand_id = NULL WHERE created_brand_id = _brand;
 INSERT INTO public.admin_audit_log(admin_user_id, action, workspace_id, target, reason) VALUES (_admin, 'directory_brand_delete', b.workspace_id, _brand::text, jsonb_build_object('name',b.name,'slug',b.slug,'website',b.website_url,'removed_directory_reels',cardinality(ids))::text);
 DELETE FROM public.directory_brands WHERE id = _brand;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION public.admin_delete_draft_brand(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_draft_brand(uuid, uuid) TO service_role;