import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { Card, PageTitle, Pill, fmtDateTime } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { adminBlogList } from "@/lib/stillframe/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/blog/")({
  validateSearch: zodValidator(z.object({ page: fallback(z.number(), 1).default(1) })),
  head: () => ({ meta: [{ title: "Blog drafts — Gravity Pants Admin" }, { name: "description", content: "Privately review and manage blog articles before publication." }, { property: "og:title", content: "Blog drafts — Gravity Pants Admin" }, { property: "og:description", content: "Private article review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: BlogDraftList,
});
function BlogDraftList() {
  const page = Math.max(1, Math.min(10000, Math.floor(Route.useSearch().page)));
  const list = useServerFn(adminBlogList);
  const q = useQuery({ queryKey: ["admin", "blog", page], queryFn: () => list({ data: { page } }) });
  return <>
    <PageTitle title="Blog drafts" sub="Review privately. Saving never publishes an article." right={<Button asChild><Link to="/admin/blog/$id" params={{ id: "new" }}>New article</Link></Button>} />
    {q.isPending ? <p role="status">Loading articles…</p> : q.isError ? <Card><p role="alert">Couldn't load blog drafts.</p><Button variant="outline" onClick={() => void q.refetch()}>Try again</Button></Card> : <>
      <p className="mb-3 text-[14px] text-secondary-text tabular-nums">{q.data.total} articles · Staff only</p>
      <div className="space-y-3">{q.data.rows.map((r) => <Card key={r.id}><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0"><div className="mb-2 flex flex-wrap gap-2"><Pill tone={r.publishedAt ? "good" : "plain"}>{r.publishedAt ? "Published · draft editable" : "Unpublished"}</Pill><span className="text-[13px] text-secondary-text">{r.tag}</span></div>
        <h2 className="break-words text-[18px] font-semibold">{r.title}</h2><p className="mt-1 break-all text-[13px] text-secondary-text">{r.slug}</p><p className="mt-2 text-[12px] text-secondary-text tabular-nums">Saved {fmtDateTime(r.updated_at)}</p></div>
        <Button asChild variant="outline" className="shrink-0"><Link to="/admin/blog/$id" params={{ id: r.id }} aria-label={`Review ${r.title}`}>Review draft</Link></Button>
      </div></Card>)}</div>
      {!q.data.rows.length && <Card>No articles on this page. Create a draft to get started.</Card>}
      <div className="mt-5 flex gap-3">{page > 1 && <Button asChild variant="outline"><Link to="/admin/blog" search={{ page: page - 1 }}>Previous</Link></Button>}{page * 12 < q.data.total && <Button asChild variant="outline"><Link to="/admin/blog" search={{ page: page + 1 }}>Next</Link></Button>}</div>
    </>}
  </>;
}
