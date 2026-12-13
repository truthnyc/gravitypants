ALTER TABLE public.brand_kits ADD COLUMN brief jsonb;
ALTER TABLE public.brand_kit ADD COLUMN brief jsonb;
CREATE FUNCTION public.brief_ok(b jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE k text; v jsonb; total integer := 0;
BEGIN
 IF b IS NULL THEN RETURN true; END IF;
 IF jsonb_typeof(b) <> 'object' THEN RETURN false; END IF;
 FOR k,v IN SELECT * FROM jsonb_each(b) LOOP
  IF k IN ('makes','audience','cta') THEN
   IF jsonb_typeof(v) <> 'string' THEN RETURN false; END IF;
   total := total + char_length(v #>> '{}');
  ELSIF k IN ('messages','never_claim') THEN
   IF jsonb_typeof(v) <> 'array' THEN RETURN false; END IF;
   IF k = 'messages' AND jsonb_array_length(v) > 5 THEN RETURN false; END IF;
   IF EXISTS (SELECT 1 FROM jsonb_array_elements(v) x WHERE jsonb_typeof(x) <> 'string') THEN RETURN false; END IF;
   total := total + (SELECT coalesce(sum(char_length(x #>> '{}')),0) FROM jsonb_array_elements(v) x);
  ELSE RETURN false;
  END IF;
 END LOOP;
 RETURN total <= 1500;
END $$;
ALTER TABLE public.brand_kits ADD CONSTRAINT brand_kits_brief_ok CHECK (public.brief_ok(brief));
ALTER TABLE public.brand_kit ADD CONSTRAINT brand_kit_brief_ok CHECK (public.brief_ok(brief));