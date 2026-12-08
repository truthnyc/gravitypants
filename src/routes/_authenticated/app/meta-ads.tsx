import { createFileRoute, redirect } from "@tanstack/react-router";

// Meta ad results now live on the Results page's "Meta ads" tab; old links keep working.
export const Route = createFileRoute("/_authenticated/app/meta-ads")({
  head: () => ({
    meta: [
      { title: "Meta Ads — Gravity Pants" },
      { name: "description", content: "Spend, reach, clicks and purchases for your Facebook and Instagram ads." },
      { property: "og:title", content: "Meta Ads — Gravity Pants" },
      { property: "og:description", content: "See how your Facebook and Instagram ads perform." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => { throw redirect({ to: "/app/results", search: { tab: "meta", range: "28", campaign: "", from: "", to: "" } }); },
});
