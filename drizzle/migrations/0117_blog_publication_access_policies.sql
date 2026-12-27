DROP POLICY blog_publications_staff ON public.blog_publications;
CREATE POLICY blog_publications_insert ON public.blog_publications FOR INSERT TO authenticated WITH CHECK ((select public.is_platform_admin()));
CREATE POLICY blog_publications_update ON public.blog_publications FOR UPDATE TO authenticated USING ((select public.is_platform_admin())) WITH CHECK ((select public.is_platform_admin()));
CREATE POLICY blog_publications_delete ON public.blog_publications FOR DELETE TO authenticated USING ((select public.is_platform_admin()));
ALTER POLICY blog_drafts_staff ON public.blog_drafts USING ((select public.is_platform_admin())) WITH CHECK ((select public.is_platform_admin()));