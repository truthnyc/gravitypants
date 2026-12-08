CREATE OR REPLACE FUNCTION public.guard_directory_media_paths()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ws text;
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' OR current_user IN ('postgres', 'supabase_admin') OR public.is_platform_admin() THEN
    RETURN NEW;
  END IF;
  IF TG_TABLE_NAME = 'directory_brands' THEN
    IF NEW.logo_url IS DISTINCT FROM (CASE WHEN TG_OP = 'UPDATE' THEN OLD.logo_url ELSE NULL END)
       AND NEW.logo_url IS NOT NULL AND NEW.logo_url NOT LIKE 'https://%'
       AND NEW.logo_url NOT LIKE ('brand-assets:' || NEW.workspace_id::text || '/%') THEN
      RAISE EXCEPTION 'Logo must be a file in your own workspace';
    END IF;
    RETURN NEW;
  END IF;
  SELECT workspace_id::text INTO ws FROM public.directory_brands WHERE id = NEW.brand_id;
  IF TG_OP = 'INSERT' OR NEW.poster_url IS DISTINCT FROM OLD.poster_url THEN
    IF NEW.poster_url IS NOT NULL AND NEW.poster_url NOT LIKE 'https://%' AND NEW.poster_url NOT LIKE ('media:' || ws || '/%') THEN
      RAISE EXCEPTION 'Poster must be a file in your own workspace';
    END IF;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.video_url IS DISTINCT FROM OLD.video_url THEN
    IF NEW.video_url IS NOT NULL AND NEW.video_url NOT LIKE 'https://%' AND NEW.video_url NOT LIKE ('media:' || ws || '/%') THEN
      RAISE EXCEPTION 'Video must be a file in your own workspace';
    END IF;
  END IF;
  IF (TG_OP = 'INSERT' OR NEW.ad_id IS DISTINCT FROM OLD.ad_id) AND NEW.ad_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.projects p WHERE p.id = NEW.ad_id AND p.workspace_id::text = ws) THEN
      RAISE EXCEPTION 'Ad must belong to your own workspace';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.guard_directory_media_paths() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS guard_directory_brand_media ON public.directory_brands;
CREATE TRIGGER guard_directory_brand_media BEFORE INSERT OR UPDATE OF logo_url ON public.directory_brands
  FOR EACH ROW EXECUTE FUNCTION public.guard_directory_media_paths();
DROP TRIGGER IF EXISTS guard_directory_reel_media ON public.directory_reels;
CREATE TRIGGER guard_directory_reel_media BEFORE INSERT OR UPDATE OF poster_url, video_url, ad_id ON public.directory_reels
  FOR EACH ROW EXECUTE FUNCTION public.guard_directory_media_paths();