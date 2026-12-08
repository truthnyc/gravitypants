import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

// Your Ads became Reels; old links (and post-signup welcome/plan params) carry over.
export const Route = createFileRoute("/_authenticated/app/ads")({
  validateSearch: z.object({ welcome: z.coerce.string().optional(), template: z.coerce.string().optional(), plan: z.coerce.string().optional(), billing: z.coerce.string().optional() }),
  beforeLoad: ({ search }) => { throw redirect({ to: "/app/reels", search: { ...search } as never, replace: true }); },
});
