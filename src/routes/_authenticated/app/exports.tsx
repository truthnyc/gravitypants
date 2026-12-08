import { createFileRoute } from "@tanstack/react-router";
import { ExportsPage } from "@/components/reels/ExportsList";

export const Route = createFileRoute("/_authenticated/app/exports")({
  head: () => ({
    meta: [
      { title: "Previous Exports — Gravity Pants" },
      { name: "description", content: "Download the videos and GIFs you exported in the last 30 days." },
      { property: "og:title", content: "Previous Exports — Gravity Pants" },
      { property: "og:description", content: "Every finished export, kept for 30 days." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ExportsPage,
});

