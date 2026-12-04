ALTER TABLE public.brand_outreach
  ADD COLUMN IF NOT EXISTS rights_confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS rights_wording_version text,
  ADD COLUMN IF NOT EXISTS rights_confirmed_email text;

CREATE TABLE public.brand_reel_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outreach_id uuid NOT NULL UNIQUE REFERENCES public.brand_outreach(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  brand text NOT NULL,
  file_path text NOT NULL,
  format text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.brand_reel_claims TO authenticated;
GRANT ALL ON public.brand_reel_claims TO service_role;
ALTER TABLE public.brand_reel_claims ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own claimed reels" ON public.brand_reel_claims FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id::text));
CREATE INDEX brand_reel_claims_ws_idx ON public.brand_reel_claims(workspace_id);

CREATE TABLE public.claim_product_media (
  claim_id uuid NOT NULL REFERENCES public.brand_reel_claims(id) ON DELETE CASCADE,
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  product_id text NOT NULL,
  product_title text,
  status text NOT NULL CHECK (status IN ('added','failed')),
  error text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (claim_id, product_id)
);
GRANT SELECT ON public.claim_product_media TO authenticated;
GRANT ALL ON public.claim_product_media TO service_role;
ALTER TABLE public.claim_product_media ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own product media" ON public.claim_product_media FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id::text));