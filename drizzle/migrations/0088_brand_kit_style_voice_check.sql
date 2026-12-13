CREATE OR REPLACE FUNCTION public.brand_kit_style_voice_check() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.style IS NOT NULL AND jsonb_typeof(NEW.style) <> 'object' THEN RAISE EXCEPTION 'Kit style must be an object'; END IF;
  IF NEW.voice IS NOT NULL THEN
    IF jsonb_typeof(NEW.voice) <> 'object' THEN RAISE EXCEPTION 'Kit voice must be an object'; END IF;
    IF length(coalesce(NEW.voice->>'tone','')) > 280 THEN RAISE EXCEPTION 'Tone is limited to 280 characters'; END IF;
    IF jsonb_typeof(NEW.voice->'examples') = 'array' AND jsonb_array_length(NEW.voice->'examples') > 5 THEN RAISE EXCEPTION 'Up to five example lines'; END IF;
    IF jsonb_typeof(NEW.voice->'banned') = 'array' AND jsonb_array_length(NEW.voice->'banned') > 50 THEN RAISE EXCEPTION 'Up to 50 banned words'; END IF;
  END IF;
  IF pg_column_size(NEW.style) > 8000 OR pg_column_size(NEW.voice) > 8000 THEN RAISE EXCEPTION 'Kit settings are too large'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS brand_kit_style_voice_check ON public.brand_kits;
CREATE TRIGGER brand_kit_style_voice_check BEFORE INSERT OR UPDATE OF style, voice ON public.brand_kits
  FOR EACH ROW EXECUTE FUNCTION public.brand_kit_style_voice_check();