import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { claimInvitedReel } from "@/lib/directory/claim-reel.functions";

export const Route = createFileRoute("/_authenticated/app/claim/")({
  validateSearch: z.object({ invite: z.string().regex(/^[a-f0-9]{24,128}$/).optional(), via: z.enum(["shopify", "download"]).optional() }),
  head: () => ({
    meta: [
      { title: "Adding your reel — Gravity Pants" },
      { name: "description", content: "Copying your approved Aimanté reel into your Gravity Pants account." },
      { property: "og:title", content: "Adding your reel — Gravity Pants" },
      { property: "og:description", content: "Your approved reel, ready for your own store." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ClaimStart,
});

function ClaimStart() {
  const { invite, via } = Route.useSearch();
  const claim = useServerFn(claimInvitedReel);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(invite ? null : "This link is missing its invitation. Open it again from your email.");
  useEffect(() => {
    if (!invite) return;
    void claim({ data: { token: invite, workspaceId: getWorkspaceId() } })
      .then((r) => (r.ok ? navigate({ to: "/app/claim/$id", params: { id: r.id }, search: { tab: via === "download" ? "download" : "shopify" }, replace: true }) : setError(r.error)))
      .catch(() => setError("We couldn't add your reel. Try again."));
  }, [invite]);
  return (
    <main className="mx-auto max-w-[620px] px-5 py-20">
      {error ? (
        <>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em]">We couldn't add your reel</h1>
          <p className="mt-3 text-[16px] text-secondary-text" role="alert">{error}</p>
          <Button asChild className="mt-6"><Link to="/app/brand-home">Go to Brand home</Link></Button>
        </>
      ) : (
        <p className="text-[18px] text-secondary-text" aria-busy="true">Adding your reel to your account…</p>
      )}
    </main>
  );
}
