import { createFileRoute } from "@tanstack/react-router";
import { NewAdFormatStep } from "@/components/editor/FormatStep";

export const Route = createFileRoute("/_authenticated/app/new_/format")({
  head: () => ({
    meta: [
      { title: "Start from a template — Gravity Pants" },
      { name: "description", content: "Start a new reel from a template or a product link, with your main size and brand kit." },
      { property: "og:title", content: "Start from a template — Gravity Pants" },
      { property: "og:description", content: "Start a new reel from a template or a product link." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewAdFormatStep,
});
