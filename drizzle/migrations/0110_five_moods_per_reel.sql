CREATE OR REPLACE FUNCTION public.reel_mood_cap() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE n int;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.moods IS NOT DISTINCT FROM OLD.moods THEN RETURN NEW; END IF;
  SELECT count(*) INTO n FROM unnest(coalesce(NEW.moods,'{}')) x WHERE NOT EXISTS (SELECT 1 FROM public.moods m WHERE m.name = lower(x) AND m.kind <> 'mood');
  IF n > 5 THEN RAISE EXCEPTION 'A reel can have at most 5 moods' USING ERRCODE = 'check_violation'; END IF;
  RETURN NEW;
END $$;