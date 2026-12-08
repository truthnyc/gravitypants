import { createFileRoute, redirect } from "@tanstack/react-router";
import { siteHead } from "@/lib/site/seo";

type Search = { code?: string };
export const Route = createFileRoute("/meta-deletion")({
  validateSearch: (search): Search => typeof search["code"] === "string" && search["code"].length <= 100 ? { code: search["code"] } : {},
  beforeLoad: ({ search }) => { throw redirect({ to: "/meta-deletion-status", search, statusCode: 301 }); },
  head: () => siteHead({ path: "/meta-deletion", title: "Meta deletion lookup moved — Gravity Pants", description: "Gravity Pants Meta deletion requests can be checked on the current status page.", noindex: true }),
});
