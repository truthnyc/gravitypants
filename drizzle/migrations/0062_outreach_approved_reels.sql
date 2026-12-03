ALTER TABLE public.brand_outreach
  ADD COLUMN IF NOT EXISTS preview_path text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;