import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/campaign-monitor/draft/$id")({ server: { handlers: { GET: async ({ request, params }) => {
  const { serveDraftContent } = await import("@/lib/campaign-monitor/content.server");
  return serveDraftContent(request, params.id, async (id, hash) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("campaign_monitor_drafts").select("html,token_hash,expires_at,status")
      .eq("id", id).eq("token_hash", hash).gt("expires_at", new Date().toISOString()).maybeSingle();
    return error ? null : data;
  });
} } } });