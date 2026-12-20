import { createFileRoute } from "@tanstack/react-router";
import { redirectShopifyWelcome } from "@/lib/shopify/welcome-redirect";

export const Route = createFileRoute("/welcome")({
  server: {
    handlers: {
      GET: ({ request }) => redirectShopifyWelcome(request),
      HEAD: ({ request }) => redirectShopifyWelcome(request),
    },
  },
});