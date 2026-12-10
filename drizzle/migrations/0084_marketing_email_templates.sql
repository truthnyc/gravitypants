CREATE TABLE public.marketing_email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  subject text NOT NULL DEFAULT '' CHECK (char_length(subject) <= 200),
  html text NOT NULL CHECK (char_length(html) <= 400000),
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketing_email_templates TO authenticated;
GRANT ALL ON public.marketing_email_templates TO service_role;
ALTER TABLE public.marketing_email_templates ENABLE ROW LEVEL SECURITY;
CREATE INDEX marketing_email_templates_updated_idx ON public.marketing_email_templates (updated_at DESC);
CREATE POLICY "Staff read templates" ON public.marketing_email_templates FOR SELECT TO authenticated USING ((select public.is_platform_admin()));
CREATE POLICY "Staff add templates" ON public.marketing_email_templates FOR INSERT TO authenticated WITH CHECK ((select public.is_platform_admin()) AND created_by = (select auth.uid()) AND updated_by = (select auth.uid()));
CREATE POLICY "Staff edit templates" ON public.marketing_email_templates FOR UPDATE TO authenticated USING ((select public.is_platform_admin())) WITH CHECK ((select public.is_platform_admin()) AND updated_by = (select auth.uid()));
CREATE POLICY "Staff delete templates" ON public.marketing_email_templates FOR DELETE TO authenticated USING ((select public.is_platform_admin()));