CREATE OR REPLACE FUNCTION public._ft_raw(base jsonb, fo jsonb, fmt text, el text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN fmt IS NOT NULL AND jsonb_typeof(fo->fmt->el) = 'null' THEN NULL
    WHEN fmt IS NOT NULL AND jsonb_typeof(fo->fmt->el) = 'object' AND jsonb_typeof(fo->fmt->el->'text') = 'string' THEN fo->fmt->el->>'text'
    WHEN jsonb_typeof(base) = 'object' THEN coalesce(base->>'text', '')
    WHEN fmt IS NOT NULL AND jsonb_typeof(fo->fmt->el) = 'object' THEN ''
    ELSE NULL END
$$;
CREATE OR REPLACE FUNCTION public._ft_placeholder(t text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT t IS NOT NULL AND (btrim(t) ~* '^your headline$' OR btrim(t) ~* '^a short line$' OR t ~* 'lorem ipsum'
    OR btrim(t) ~* '^headline( here)?$' OR btrim(t) ~* '^your (text|brand|tagline)( here)?$' OR t ~ '\[[^\]]+\]' OR btrim(t) ~* '^type (something|here)')
$$;
-- Shown words per frame, size and element (main size plus listed sizes).
CREATE OR REPLACE FUNCTION public._ft_shown(h jsonb, s jsonb, fo jsonb, sizes text[]) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT coalesce(jsonb_object_agg(z, jsonb_build_array(public._ft_raw(h, fo, z, 'headline'), public._ft_raw(s, fo, z, 'subline'))), '{}'::jsonb)
  FROM unnest(sizes) z
$$;
CREATE OR REPLACE FUNCTION public._ft_repair(INOUT h jsonb, INOUT s jsonb, INOUT fo jsonb, main text, sizes text[]) LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE el text; base jsonb; shown text; z text; own jsonb; before text; vis boolean;
BEGIN
  fo := coalesce(fo, '{}'::jsonb);
  FOREACH el IN ARRAY ARRAY['headline','subline'] LOOP
    base := CASE WHEN el = 'headline' THEN h ELSE s END;
    shown := public._ft_raw(base, fo, main, el);
    IF shown IS NOT NULL AND (base->>'text') IS DISTINCT FROM shown AND NOT (jsonb_typeof(base) IS DISTINCT FROM 'object' AND shown = '') THEN
      FOREACH z IN ARRAY sizes LOOP
        CONTINUE WHEN z = main;
        own := fo->z->el;
        CONTINUE WHEN jsonb_typeof(own) = 'null';
        CONTINUE WHEN jsonb_typeof(own) = 'object' AND jsonb_typeof(own->'text') = 'string';
        before := coalesce(public._ft_raw(base, fo, z, el), '');
        IF before <> shown THEN
          fo := jsonb_set(fo, ARRAY[z], coalesce(fo->z, '{}'::jsonb) || jsonb_build_object(el, coalesce(own, '{}'::jsonb) || jsonb_build_object('text', before)));
        END IF;
      END LOOP;
      base := CASE WHEN jsonb_typeof(base) = 'object' THEN base ELSE '{}'::jsonb END || jsonb_build_object('text', shown);
    END IF;
    -- Stored starter text that no listed size shows is cleared.
    IF jsonb_typeof(base) = 'object' AND public._ft_placeholder(base->>'text') THEN
      SELECT bool_or(public._ft_raw(base, fo, u.sz, el) = base->>'text') INTO vis FROM unnest(array_append(sizes, main)) AS u(sz);
      IF NOT coalesce(vis, false) THEN base := base || jsonb_build_object('text', ''); END IF;
    END IF;
    IF el = 'headline' THEN h := base; ELSE s := base; END IF;
  END LOOP;
END $$;

DO $$
DECLARE bad int;
BEGIN
  CREATE TEMP TABLE _ft_before ON COMMIT DROP AS
    SELECT f.id, public._ft_shown(f.headline, f.subline, f.format_overrides, array_append(coalesce(p.formats, '{}'::text[]), p.primary_format)) AS shown
    FROM public.frames f JOIN public.projects p ON p.id = f.project_id;

  UPDATE public.frames f SET headline = r.h, subline = r.s, format_overrides = r.fo
  FROM (
    SELECT f2.id, x.h, x.s, x.fo, f2.headline oh, f2.subline os, coalesce(f2.format_overrides, '{}'::jsonb) ofo
    FROM public.frames f2 JOIN public.projects p ON p.id = f2.project_id,
    LATERAL public._ft_repair(f2.headline, f2.subline, f2.format_overrides, p.primary_format, coalesce(p.formats, '{}'::text[])) x
  ) r
  WHERE r.id = f.id AND (r.h IS DISTINCT FROM r.oh OR r.s IS DISTINCT FROM r.os OR r.fo IS DISTINCT FROM r.ofo);

  -- Nothing any size shows may change; starter text only clears where it was not shown.
  SELECT count(*) INTO bad FROM public.frames f JOIN public.projects p ON p.id = f.project_id JOIN _ft_before b ON b.id = f.id
  WHERE public._ft_shown(f.headline, f.subline, f.format_overrides, array_append(coalesce(p.formats, '{}'::text[]), p.primary_format)) IS DISTINCT FROM b.shown;
  IF bad > 0 THEN RAISE EXCEPTION 'reel words repair would change % frames', bad; END IF;
END $$;

DROP FUNCTION public._ft_repair(jsonb, jsonb, jsonb, text, text[]);
DROP FUNCTION public._ft_shown(jsonb, jsonb, jsonb, text[]);
DROP FUNCTION public._ft_placeholder(text);
DROP FUNCTION public._ft_raw(jsonb, jsonb, text, text);
