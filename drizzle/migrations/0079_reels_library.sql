CREATE EXTENSION IF NOT EXISTS pg_trgm;

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS duration_sec numeric(8,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS exported boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS on_aimante boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS channels text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS meta_status text,
  ADD COLUMN IF NOT EXISTS views_7d integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS roas_28d numeric(10,2),
  ADD COLUMN IF NOT EXISTS thumb_path text,
  ADD COLUMN IF NOT EXISTS preview_path text,
  ADD COLUMN IF NOT EXISTS search_text text NOT NULL DEFAULT '';

CREATE TABLE public.reel_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.reel_collection_items (
  collection_id uuid NOT NULL REFERENCES public.reel_collections(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_id, project_id)
);
CREATE TABLE public.reel_saved_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  params jsonb NOT NULL DEFAULT '{}',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reel_collections, public.reel_collection_items, public.reel_saved_views TO authenticated;
GRANT ALL ON public.reel_collections, public.reel_collection_items, public.reel_saved_views TO service_role;
ALTER TABLE public.reel_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_saved_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members manage collections" ON public.reel_collections FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id::text)) WITH CHECK (public.is_workspace_member(workspace_id::text));
CREATE POLICY "members manage collection items" ON public.reel_collection_items FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id::text))
  WITH CHECK (public.is_workspace_member(workspace_id::text)
    AND EXISTS (SELECT 1 FROM public.reel_collections c WHERE c.id = collection_id AND c.workspace_id = reel_collection_items.workspace_id)
    AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.workspace_id = reel_collection_items.workspace_id));
CREATE POLICY "members manage saved views" ON public.reel_saved_views FOR ALL TO authenticated
  USING (public.is_workspace_member(workspace_id::text)) WITH CHECK (public.is_workspace_member(workspace_id::text));

CREATE POLICY "members read reel thumbnails" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'reel-thumbnails' AND public.is_workspace_member((storage.foldername(name))[1]));
CREATE POLICY "members write reel thumbnails" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'reel-thumbnails' AND public.is_workspace_member((storage.foldername(name))[1]));
CREATE POLICY "members update reel thumbnails" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'reel-thumbnails' AND public.is_workspace_member((storage.foldername(name))[1]));

CREATE OR REPLACE FUNCTION public.refresh_reel_search(_p uuid) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.projects p SET search_text = lower(p.name || ' ' || array_to_string(p.tags, ' ') || ' ' ||
    coalesce((SELECT string_agg(c.name, ' ') FROM public.reel_collection_items i JOIN public.reel_collections c ON c.id = i.collection_id WHERE i.project_id = p.id), ''))
  WHERE p.id = _p;
$$;
REVOKE EXECUTE ON FUNCTION public.refresh_reel_search(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.projects_search_trg() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.search_text := lower(NEW.name || ' ' || array_to_string(NEW.tags, ' ') || ' ' ||
    coalesce((SELECT string_agg(c.name, ' ') FROM public.reel_collection_items i JOIN public.reel_collections c ON c.id = i.collection_id WHERE i.project_id = NEW.id), ''));
  RETURN NEW;
END $$;
CREATE TRIGGER projects_search BEFORE INSERT OR UPDATE OF name, tags ON public.projects FOR EACH ROW EXECUTE FUNCTION public.projects_search_trg();

CREATE OR REPLACE FUNCTION public.collection_items_trg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.refresh_reel_search(coalesce(NEW.project_id, OLD.project_id));
  RETURN NULL;
END $$;
CREATE TRIGGER collection_items_search AFTER INSERT OR DELETE ON public.reel_collection_items FOR EACH ROW EXECUTE FUNCTION public.collection_items_trg();

CREATE OR REPLACE FUNCTION public.collection_rename_trg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.refresh_reel_search(i.project_id) FROM public.reel_collection_items i WHERE i.collection_id = NEW.id;
  RETURN NULL;
END $$;
CREATE TRIGGER collection_rename AFTER UPDATE OF name ON public.reel_collections FOR EACH ROW EXECUTE FUNCTION public.collection_rename_trg();

CREATE OR REPLACE FUNCTION public.frames_duration_trg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _p uuid := coalesce(NEW.project_id, OLD.project_id);
BEGIN
  UPDATE public.projects SET duration_sec = coalesce((SELECT sum(duration_sec) FROM public.frames WHERE project_id = _p), 0) WHERE id = _p;
  RETURN NULL;
END $$;
CREATE TRIGGER frames_duration AFTER INSERT OR DELETE OR UPDATE OF duration_sec ON public.frames FOR EACH ROW EXECUTE FUNCTION public.frames_duration_trg();

CREATE OR REPLACE FUNCTION public.export_usage_flag_trg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.project_id IS NOT NULL THEN UPDATE public.projects SET exported = true WHERE id = NEW.project_id AND NOT exported; END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER export_usage_flag AFTER INSERT ON public.export_usage FOR EACH ROW EXECUTE FUNCTION public.export_usage_flag_trg();

CREATE OR REPLACE FUNCTION public.directory_reel_flag_trg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _a uuid := coalesce(NEW.ad_id, OLD.ad_id);
BEGIN
  UPDATE public.projects SET on_aimante = EXISTS (SELECT 1 FROM public.directory_reels WHERE ad_id = _a AND status = 'live') WHERE id = _a;
  RETURN NULL;
END $$;
CREATE TRIGGER directory_reel_flag AFTER INSERT OR DELETE OR UPDATE OF status, ad_id ON public.directory_reels FOR EACH ROW EXECUTE FUNCTION public.directory_reel_flag_trg();

CREATE OR REPLACE FUNCTION public.meta_object_flag_trg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.level <> 'ad' OR NEW.reel_id IS NULL THEN RETURN NULL; END IF;
  UPDATE public.projects SET meta_status = coalesce(NEW.effective_status, NEW.status),
    channels = CASE WHEN 'meta' = ANY(channels) THEN channels ELSE channels || 'meta'::text END
  WHERE id = NEW.reel_id AND workspace_id = NEW.workspace_id;
  RETURN NULL;
END $$;
CREATE TRIGGER meta_object_flag AFTER INSERT OR UPDATE OF status, effective_status ON public.meta_objects FOR EACH ROW EXECUTE FUNCTION public.meta_object_flag_trg();

CREATE OR REPLACE FUNCTION public.refresh_reel_stats() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.projects p SET roas_28d = s.roas FROM (
    SELECT o.reel_id AS rid, CASE WHEN sum(i.spend) > 0 THEN round(sum(i.purchase_value) / sum(i.spend), 2) END AS roas
    FROM public.meta_insights_daily i JOIN public.meta_objects o ON o.meta_id = i.ad_id AND o.level = 'ad'
    WHERE i.date >= current_date - 28 AND o.reel_id IS NOT NULL
    GROUP BY 1) s WHERE p.id = s.rid;
$$;
REVOKE EXECUTE ON FUNCTION public.refresh_reel_stats() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_reel_stats() TO service_role;

UPDATE public.projects p SET
  duration_sec = coalesce((SELECT sum(duration_sec) FROM public.frames f WHERE f.project_id = p.id), 0),
  exported = EXISTS (SELECT 1 FROM public.export_usage u WHERE u.project_id = p.id),
  on_aimante = EXISTS (SELECT 1 FROM public.directory_reels d WHERE d.ad_id = p.id AND d.status = 'live'),
  search_text = lower(p.name);

CREATE INDEX IF NOT EXISTS projects_ws_created_idx ON public.projects (workspace_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS projects_ws_updated_idx ON public.projects (workspace_id, updated_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS projects_ws_views_idx ON public.projects (workspace_id, views_7d DESC, id DESC);
CREATE INDEX IF NOT EXISTS projects_ws_roas_idx ON public.projects (workspace_id, roas_28d DESC NULLS LAST, id DESC);
CREATE INDEX IF NOT EXISTS projects_tags_idx ON public.projects USING gin (tags);
CREATE INDEX IF NOT EXISTS projects_search_trgm_idx ON public.projects USING gin (search_text gin_trgm_ops);
CREATE INDEX IF NOT EXISTS reel_collection_items_project_idx ON public.reel_collection_items (project_id);