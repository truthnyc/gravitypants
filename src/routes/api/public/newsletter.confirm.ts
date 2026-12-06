import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const tokenSchema = z.string().min(20).max(4096);

function result(site: "aimante" | "gravitypants", status: "success" | "error") {
  return new Response(null, {
    status: 303,
    headers: {
      Location: `/newsletter/confirmed?site=${site}&status=${status}`,
      "Cache-Control": "no-store",
    },
  });
}

export const Route = createFileRoute("/api/public/newsletter/confirm")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestUrl = new URL(request.url);
        const fallbackSite = requestUrl.hostname === "aimante.co" || requestUrl.hostname === "www.aimante.co" ? "aimante" : "gravitypants";
        const parsed = tokenSchema.safeParse(requestUrl.searchParams.get("token"));
        if (!parsed.success) return result(fallbackSite, "error");
        const { verifyNewsletterConfirmation, addConfirmedNewsletterSubscriber } = await import(
          "@/lib/site/newsletter-confirmation.server"
        );
        const confirmation = await verifyNewsletterConfirmation(parsed.data);
        if (!confirmation) return result(fallbackSite, "error");
        const site = confirmation.source.startsWith("aimante_") ? "aimante" : "gravitypants";
        try {
          await addConfirmedNewsletterSubscriber(confirmation.email, confirmation.source);
          return result(site, "success");
        } catch {
          return result(site, "error");
        }
      },
    },
  },
});
