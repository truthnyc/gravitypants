ALTER TABLE public.brand_outreach ADD COLUMN preview_project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL;
CREATE INDEX brand_outreach_preview_project_idx ON public.brand_outreach(preview_project_id);
COMMENT ON COLUMN public.brand_outreach.preview_project_id IS 'Staff-selected source project for the private invitation reel; does not grant publication or approval.';