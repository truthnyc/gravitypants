import { createFileRoute } from "@tanstack/react-router";
import { isTrackableUrl } from "@/lib/stillframe/marketing-send";

// Invitation link redirect. Public by design: records a click for a sent invitation, then sends the
// visitor on. Only our own sites are allowed as destinations, so it can't be abused as an open redirect.
export const Route = createFileRoute("/api/public/outreach/click/$id")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const to = new URL(request.url).searchParams.get("to") ?? "";
        const dest = isTrackableUrl(to) ? to : "https://aimante.co/";
        if (/^[0-9a-f-]{36}$/i.test(params.id)) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await (supabaseAdmin as any).rpc("record_outreach_event", { _id: params.id, _kind: "click" }).then(() => undefined, () => undefined);
        }
        return new Response(null, { status: 302, headers: { Location: dest, "Cache-Control": "no-store" } });
      },
    },
  },
});
