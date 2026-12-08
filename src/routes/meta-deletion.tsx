import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { CheckCircle2, Search } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getMetaDeletionStatus } from "@/lib/meta/deletion.functions";
import { siteHead } from "@/lib/site/seo";

const deletionQuery = (code: string) => queryOptions({
  queryKey: ["meta-deletion-status", code],
  queryFn: () => getMetaDeletionStatus({ data: { code } }),
  staleTime: 60_000,
});

type Search = { code?: string };

export const Route = createFileRoute("/meta-deletion")({
  validateSearch: (search): Search => typeof search["code"] === "string" && search["code"].length <= 100 ? { code: search["code"] } : {},
  loaderDeps: ({ search }) => ({ code: search.code ?? "" }),
  loader: ({ context, deps }) => deps.code ? context.queryClient.ensureQueryData(deletionQuery(deps.code)) : undefined,
  head: () => {
    const head = siteHead({ path: "/meta-deletion", title: "Meta data deletion status — Gravity Pants", description: "Check the status of a Gravity Pants Meta data deletion request with your confirmation code.", noindex: true });
    return { ...head, meta: head.meta.filter((tag) => !("property" in tag && (tag.property === "og:image" || tag.property === "og:image:alt")) && !("name" in tag && tag.name === "twitter:image")) };
  },
  component: MetaDeletionPage,
});

function MetaDeletionPage() {
  const { code } = Route.useSearch();
  const navigate = useNavigate();
  const [value, setValue] = useState(code ?? "");
  useEffect(() => setValue(code ?? ""), [code]);

  return (
    <SiteShell>
      <main className="mx-auto max-w-[760px] px-5 pb-24 pt-16 md:pt-24">
        <p className="text-[15px] font-semibold text-site-eyebrow">Privacy</p>
        <h1 className="mt-3 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-site-ink md:text-[56px]">Meta data deletion status</h1>
        <p className="mt-6 text-[17px] leading-[1.5] text-site-secondary">Enter the confirmation code Meta gave you to check whether Gravity Pants has deleted the Meta connection data associated with your request.</p>

        <form className="mt-8 flex flex-col gap-3 sm:flex-row" onSubmit={(event) => {
          event.preventDefault();
          const next = value.trim();
          if (next) void navigate({ to: "/meta-deletion", search: { code: next } });
        }}>
          <label className="min-w-0 flex-1">
            <span className="mb-2 block text-[14px] font-medium text-site-ink">Confirmation code</span>
            <Input value={value} onChange={(event) => setValue(event.target.value)} maxLength={100} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Paste your confirmation code" className="h-12 rounded-sm bg-site-page text-site-ink" />
          </label>
          <Button type="submit" variant="site" size="site" disabled={!value.trim()} className="self-end"><Search size={18} strokeWidth={1.7} />Check status</Button>
        </form>

        {code ? <StatusResult code={code} /> : (
          <p className="mt-8 rounded-sm border border-site-hairline bg-site-panel p-5 text-[15px] leading-relaxed text-site-secondary">Your code is shown with the deletion confirmation in your Facebook settings. It looks like a string of letters, numbers and hyphens.</p>
        )}

        <section className="mt-10 border-t border-site-hairline pt-8 text-[15px] leading-[1.55] text-site-secondary">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-site-ink">What this request deletes</h2>
          <p className="mt-3">Gravity Pants removes the stored Meta access token, shared asset choices and connected Meta identity from every matching workspace. Your Gravity Pants account, photos, reels and exports are not deleted.</p>
          <p className="mt-3">Questions about a request? Email <a href="mailto:info@gravitypants.com" className="text-link hover:underline">info@gravitypants.com</a>.</p>
        </section>
      </main>
    </SiteShell>
  );
}

function StatusResult({ code }: { code: string }) {
  const { data: result } = useSuspenseQuery(deletionQuery(code));
  if (!result.found) return (
    <div role="alert" className="mt-8 rounded-sm border border-site-hairline bg-site-panel p-5">
      <h2 className="text-[18px] font-semibold text-site-ink">We couldn't find that request</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-site-secondary">Check the code and try again. If it still isn't found, contact us so we can help.</p>
    </div>
  );

  return (
    <section aria-live="polite" className="mt-8 rounded-sm border border-site-hairline bg-site-panel p-5">
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 shrink-0 text-site-primary" size={24} strokeWidth={1.7} />
        <div>
          <h2 className="text-[20px] font-semibold text-site-ink">Deletion completed</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-site-secondary">The Meta connection data held by Gravity Pants for this request has been deleted.</p>
        </div>
      </div>
      <dl className="mt-5 grid gap-3 border-t border-site-hairline pt-4 text-[14px] sm:grid-cols-2">
        <div><dt className="text-site-muted">Requested</dt><dd className="mt-1 tabular-nums text-site-ink">{formatDate(result.requestedAt)}</dd></div>
        <div><dt className="text-site-muted">Completed</dt><dd className="mt-1 tabular-nums text-site-ink">{formatDate(result.completedAt)}</dd></div>
      </dl>
    </section>
  );
}

function formatDate(value: string) {
  return `${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value))} UTC`;
}
