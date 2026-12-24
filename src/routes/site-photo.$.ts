import { createFileRoute } from "@tanstack/react-router";
import { SIZED_WIDTHS, sizedPhotoPath, sizedWidth } from "@/lib/site/sized-photo";

// Permanent public address for homepage photos chosen by staff (stored privately under
// site-reels/homepage/). Only that folder is served, so other private files stay private.
export const Route = createFileRoute("/site-photo/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const name = params._splat ?? "";
        if (!/^[0-9a-zA-Z_-]+\.(png|jpe?g|webp|gif)$/.test(name)) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // ?w=320 or ?w=640 serves the right-sized copy made at upload; a photo without that copy falls back to the next larger one, then the original.
        const wanted = sizedWidth(new URL(request.url).searchParams.get("w"));
        if (wanted) {
          for (const width of SIZED_WIDTHS.filter((w) => w >= wanted)) {
            const sized = await supabaseAdmin.storage.from("site-reels").download(sizedPhotoPath(name, width));
            if (!sized.error && sized.data) return new Response(sized.data, { headers: { "content-type": "image/webp", "cache-control": width === wanted ? "public, max-age=31536000, immutable" : "public, max-age=3600" } });
          }
          const original = await supabaseAdmin.storage.from("site-reels").download(`homepage/${name}`);
          if (original.error || !original.data) return new Response("Not found", { status: 404 });
          const e = name.split(".").pop()!.toLowerCase();
          return new Response(original.data, { headers: { "content-type": e === "jpg" || e === "jpeg" ? "image/jpeg" : `image/${e}`, "cache-control": "public, max-age=3600" } });
        }
        const { data, error } = await supabaseAdmin.storage.from("site-reels").download(`homepage/${name}`);
        if (error || !data) return new Response("Not found", { status: 404 });
        const ext = name.split(".").pop()!.toLowerCase();
        const type = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : `image/${ext}`;
        return new Response(data, { headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable" } });
      },
    },
  },
});
