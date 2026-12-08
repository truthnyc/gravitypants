import { createFileRoute } from "@tanstack/react-router";
import { metaDeletionStatusUrl } from "@/lib/meta/meta";

// Meta's data deletion callback. Atomically removes stored connections and records a status receipt.
export const Route = createFileRoute("/api/public/meta/deletion")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { metaEnv, parseSignedRequest } = await import("@/lib/meta/meta.server");
        const env = metaEnv();
        if (!env) return new Response("Not configured", { status: 503 });
        const form = await request.formData().catch(() => null);
        const signed = String(form?.get("signed_request") ?? "");
        const userId = signed.length < 4000 ? await parseSignedRequest(signed, env.secret) : null;
        if (!userId) return new Response("Invalid request", { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: code, error } = await supabaseAdmin.rpc("complete_meta_deletion", { _user_id: userId });
        if (error || !code) {
          console.error("Meta data deletion failed", error?.message ?? "No confirmation code returned");
          return new Response("Couldn't complete the deletion request", { status: 500 });
        }
        return Response.json({ url: metaDeletionStatusUrl(code), confirmation_code: code });
      },
    },
  },
});
