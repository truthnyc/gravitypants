import { createFileRoute } from "@tanstack/react-router";
import { Check, CircleAlert } from "lucide-react";
import { z } from "zod";
import { AimanteShell, useBrandSite } from "@/components/site/AimanteShell";
import { AIMANTE_ORIGIN, GP_ORIGIN } from "@/lib/site/brand-site";
import { SiteShell } from "@/components/site/SiteShell";
import { siteHead } from "@/lib/site/seo";

const searchSchema = z.object({
  site: z.enum(["aimante", "gravitypants"]).optional(),
  status: z.enum(["success", "error"]).optional(),
});

export const Route = createFileRoute("/newsletter/confirmed")({
  validateSearch: searchSchema,
  head: () => siteHead({
    path: "/newsletter/confirmed",
    title: "Newsletter confirmation — Gravity Pants",
    description: "Confirm your Gravity Pants newsletter or Aimanté letter subscription.",
    noindex: true,
  }),
  component: NewsletterConfirmedPage,
});

function ConfirmationContent({ aimante, success }: { aimante: boolean; success: boolean }) {
  const title = success ? "You’re confirmed." : "This link didn’t work.";
  const description = success
    ? aimante
      ? "Thanks for confirming. Your first Aimanté letter arrives with the next issue."
      : "Thanks for confirming. The next Gravity Pants newsletter will arrive in your inbox."
    : "The confirmation link may have expired or already been replaced. Subscribe again to receive a new link.";
  return (
    <main className={`mx-auto flex min-h-[62vh] max-w-[680px] flex-col items-center justify-center px-6 py-20 text-center ${aimante ? "font-ap" : ""}`}>
      <span className={`grid size-14 place-items-center rounded-full ${success ? (aimante ? "bg-ap-soft-blue text-ap-blue" : "bg-site-soft-blue text-site-primary") : "bg-ap-panel text-ap-muted"}`}>
        {success ? <Check className="size-7" strokeWidth={1.7} aria-hidden /> : <CircleAlert className="size-7" strokeWidth={1.7} aria-hidden />}
      </span>
      <h1 className={`mt-7 text-[36px] font-semibold tracking-[-0.03em] ${aimante ? "text-ap-ink" : "text-site-ink"}`}>{title}</h1>
      <p className={`mt-4 max-w-[500px] text-[17px] leading-[1.55] ${aimante ? "text-ap-body" : "text-site-secondary"}`}>{description}</p>
      {aimante ? (
        <a
          href={AIMANTE_ORIGIN}
          className="mt-8 inline-flex h-12 items-center justify-center rounded-lg bg-ap-blue px-6 text-[15px] font-semibold text-ap-card hover:bg-ap-blue-hover"
        >
          Browse Aimanté
        </a>
      ) : (
        <a
          href={GP_ORIGIN}
          className="mt-8 inline-flex h-12 items-center justify-center rounded-lg bg-site-primary px-6 text-[15px] font-semibold text-site-page"
        >
          Back to Gravity Pants
        </a>
      )}
    </main>
  );
}

function NewsletterConfirmedPage() {
  const search = Route.useSearch();
  const brand = useBrandSite();
  const aimante = search.site === "aimante" || (search.site === undefined && brand === "aimante");
  const content = <ConfirmationContent aimante={aimante} success={search.status === "success"} />;
  return aimante ? <AimanteShell homeHref={AIMANTE_ORIGIN}>{content}</AimanteShell> : <SiteShell homeHref={GP_ORIGIN}>{content}</SiteShell>;
}
