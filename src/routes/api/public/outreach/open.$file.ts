import { createFileRoute } from "@tanstack/react-router";

// Invitation open pixel. Public by design: email apps load it without signing in. It only bumps the
// open counter for an already-sent invitation id (unguessable uuid) and returns no data.
const GIF = Uint8Array.from(atob("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7"), (c) => c.charCodeAt(0));
export const Route = createFileRoute("/api/public/outreach/open/$file")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = params.file.replace(/\.gif$/, "");
        if (/^[0-9a-f-]{36}$/i.test(id)) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          await (supabaseAdmin as any).rpc("record_outreach_event", { _id: id, _kind: "open" }).then(() => undefined, () => undefined);
        }
        return new Response(GIF, { headers: { "Content-Type": "image/gif", "Cache-Control": "no-store, max-age=0" } });
      },
    },
  },
});
