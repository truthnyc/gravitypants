import { createFileRoute } from "@tanstack/react-router";

// Meta's data deletion callback. Removes the stored connection and returns a confirmation code.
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
        await supabaseAdmin.from("meta_connections").delete().eq("meta_user_id", userId);
        const code = crypto.randomUUID();
        return Response.json({ url: `https://gravitypants.com/privacy?meta_deletion=${code}`, confirmation_code: code });
      },
    },
  },
});
