CREATE TABLE public.reel_channel_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('shopify','klaviyo')),
  target text,
  file_name text,
  sent_by uuid,
  sent_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reel_channel_sends TO authenticated;
GRANT ALL ON public.reel_channel_sends TO service_role;
ALTER TABLE public.reel_channel_sends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "members read channel sends" ON public.reel_channel_sends FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id::text));
CREATE INDEX reel_channel_sends_project_idx ON public.reel_channel_sends (project_id, sent_at DESC);

CREATE OR REPLACE FUNCTION public.channel_send_flag_trg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.projects SET channels = CASE WHEN NEW.channel = ANY(channels) THEN channels ELSE channels || NEW.channel END
  WHERE id = NEW.project_id AND workspace_id = NEW.workspace_id;
  RETURN NULL;
END $$;
CREATE TRIGGER channel_send_flag AFTER INSERT ON public.reel_channel_sends FOR EACH ROW EXECUTE FUNCTION public.channel_send_flag_trg();