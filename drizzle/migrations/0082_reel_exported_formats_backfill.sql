ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS exported_formats text[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS projects_exported_formats_gin ON public.projects USING gin (exported_formats);

CREATE OR REPLACE FUNCTION public.ratio_of_wh(_w int, _h int) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _w IS NULL OR _h IS NULL OR _h = 0 THEN NULL
    WHEN abs(_w::numeric/_h - 9.0/16) < 0.01 THEN '9:16'
    WHEN abs(_w::numeric/_h - 0.8) < 0.01 THEN '4:5'
    WHEN abs(_w::numeric/_h - 1) < 0.01 THEN '1:1'
    WHEN abs(_w::numeric/_h - 1.25) < 0.01 THEN '5:4'
    WHEN abs(_w::numeric/_h - 16.0/9) < 0.01 THEN '16:9'
  END $$;

WITH files AS (
  SELECT split_part(o.name,'/',3)::uuid AS pid, split_part(o.name,'/',4) AS stamp, o.name,
         public.ratio_of_wh((regexp_match(o.name, '_(\d+)x(\d+)\.(mp4|gif)$', 'i'))[1]::int, (regexp_match(o.name, '_(\d+)x(\d+)\.(mp4|gif)$', 'i'))[2]::int) AS ratio,
         o.name ~* '\.mp4$' AS mp4
  FROM storage.objects o
  WHERE o.bucket_id = 'media' AND split_part(o.name,'/',2) = 'exports'
    AND split_part(o.name,'/',3) ~ '^[0-9a-f-]{36}$' AND o.name ~* '_\d+x\d+\.(mp4|gif)$'
), newest AS (
  SELECT DISTINCT ON (pid) pid, stamp FROM files ORDER BY pid, stamp DESC
), agg AS (
  SELECT f.pid,
    array_agg(DISTINCT f.ratio) FILTER (WHERE f.ratio IS NOT NULL) AS fmts,
    (array_agg(f.name ORDER BY CASE f.ratio WHEN '4:5' THEN 1 WHEN '9:16' THEN 2 WHEN '1:1' THEN 3 END) FILTER (WHERE f.mp4 AND f.ratio IN ('4:5','9:16','1:1')))[1] AS prev
  FROM files f JOIN newest n ON n.pid = f.pid AND n.stamp = f.stamp GROUP BY f.pid
)
UPDATE public.projects p SET
  exported_formats = coalesce(a.fmts, '{}'),
  preview_path = coalesce(p.preview_path, a.prev)
FROM agg a WHERE a.pid = p.id AND split_part(coalesce(a.prev, p.workspace_id::text || '/'),'/',1) = p.workspace_id::text;

UPDATE public.projects p SET thumbnail_url = fr.path
FROM (
  SELECT DISTINCT ON (project_id) project_id, coalesce(photo->>'path', photo->>'url') AS path
  FROM public.frames WHERE coalesce(photo->>'path', photo->>'url') IS NOT NULL ORDER BY project_id, sort_order
) fr
WHERE fr.project_id = p.id AND p.thumb_path IS NULL AND p.thumbnail_url IS NULL
  AND split_part(fr.path,'/',1) = p.workspace_id::text;