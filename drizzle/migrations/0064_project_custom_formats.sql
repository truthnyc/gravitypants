ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS custom_formats text[] NOT NULL DEFAULT '{}';

UPDATE public.projects p SET custom_formats = coalesce((
  SELECT array_agg(f ORDER BY f) FROM unnest(ARRAY['9:16','4:5','1:1','5:4','16:9']) AS f
  WHERE f <> p.primary_format AND (
    (jsonb_typeof(p.logo->'format_overrides'->f) = 'object' AND (p.logo->'format_overrides'->f) <> '{}'::jsonb)
    OR EXISTS (
      SELECT 1 FROM public.frames fr
      WHERE fr.project_id = p.id
        AND jsonb_typeof(fr.format_overrides->f) = 'object'
        AND (fr.format_overrides->f) <> '{}'::jsonb
    )
  )
), '{}');

COMMENT ON COLUMN public.projects.custom_formats IS 'Non-main sizes the user customized; every other non-main size is derived automatically from primary_format.';