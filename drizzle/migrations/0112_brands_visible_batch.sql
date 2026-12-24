CREATE OR REPLACE FUNCTION public.brands_visible(_brands uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $$
  SELECT b FROM unnest(_brands) AS b WHERE private.brand_visible(b)
$$;

REVOKE ALL ON FUNCTION public.brands_visible(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.brands_visible(uuid[]) TO service_role;