ALTER TABLE public.brand_kits ADD COLUMN IF NOT EXISTS style jsonb, ADD COLUMN IF NOT EXISTS voice jsonb;
COMMENT ON COLUMN public.brand_kits.style IS 'Optional kit style: headline/subline text style, allowed colours, positions per size, motion. Null = none.';
COMMENT ON COLUMN public.brand_kits.voice IS 'Optional kit voice: {tone, examples[<=5], banned[]}. Null = none.';