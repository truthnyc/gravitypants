import { createFileRoute } from "@tanstack/react-router";
import { NewReelScreen } from "@/components/editor/NewReelScreen";

export const Route = createFileRoute("/_authenticated/app/new")({
  head: () => ({
    meta: [
      { title: "New reel — Gravity Pants" },
      { name: "description", content: "Add photos, pick a brand kit and main size, and create your new reel." },
      { property: "og:title", content: "New reel — Gravity Pants" },
      { property: "og:description", content: "Add photos, pick a brand kit and main size, and create your new reel." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NewReelScreen,
});
