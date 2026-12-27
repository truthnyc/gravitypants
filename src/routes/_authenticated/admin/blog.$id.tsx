import { useEffect, useState } from "react";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Card, PageTitle, Pill } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { BlogArticle } from "@/components/site/BlogArticle";
import { BlogVisualEditor, useBlogVisualSources } from '@/components/admin/BlogVisualEditor';
import { adminBlogAction, adminBlogGet, adminBlogSave } from "@/lib/stillframe/admin.functions";
import { EMPTY_BLOG, blogSaveSchema, type BlogDoc, type BlogDraft, type BlogActionInput } from "@/lib/site/blog-admin";

export const Route = createFileRoute("/_authenticated/admin/blog/$id")({
  head: () => ({ meta: [{ title: "Review article — Gravity Pants Admin" }, { name: "description", content: "Edit and preview a private blog draft." }, { property: "og:title", content: "Review article — Gravity Pants Admin" }, { property: "og:description", content: "Private draft review." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: BlogEditorPage,
});
function BlogEditorPage() {
  const { id } = Route.useParams(), get = useServerFn(adminBlogGet);
  const q = useQuery({ queryKey: ["admin", "blog", id], queryFn: () => get({ data: { id } }), enabled: id !== "new" });
  if (id === "new") return <ArticleEditor key="new" row={null} />;
  if (q.isPending) return <p role="status">Loading draft…</p>;
  if (q.isError) return <Card><p role="alert">Couldn't load the draft.</p><Button variant="outline" onClick={() => void q.refetch()}>Try again</Button></Card>;
  if (!q.data) return <Card><p>Draft not found.</p><Link to="/admin/blog">All articles</Link></Card>;
  return <ArticleEditor key={id} row={q.data} />;
}
function ArticleEditor({ row }: { row: BlogDraft | null }) {
  const [doc, setDoc] = useState<BlogDoc>(row?.doc ?? EMPTY_BLOG), [notes, setNotes] = useState(row?.reviewNotes ?? "");
  const [saved, setSaved] = useState(JSON.stringify([row?.doc ?? EMPTY_BLOG, row?.reviewNotes ?? ""]));
  const [identity, setIdentity] = useState({ id: row?.id ?? null, updatedAt: row?.updatedAt ?? null });
  const [preview, setPreview] = useState(false), [confirm, setConfirm] = useState<"publish" | "unpublish" | "delete" | null>(null);
  const [live, setLive] = useState(row?.publishedAt ?? null), [error, setError] = useState<string | null>(null);
  const saveFn = useServerFn(adminBlogSave), actionFn = useServerFn(adminBlogAction), qc = useQueryClient(), navigate = Route.useNavigate();
  const dirty = JSON.stringify([doc, notes]) !== saved;
  const visualSources = useBlogVisualSources(doc.visuals ?? []);
  const save = useMutation({ mutationFn: saveFn, onSuccess: async (r) => {
    setIdentity(r); setSaved(JSON.stringify([doc, notes])); setError(null); toast.success("Draft saved. Nothing was published.");
    await qc.invalidateQueries({ queryKey: ["admin", "blog"] });
  }, onError: (e) => setError(e instanceof Error ? e.message : "Couldn't save the draft.") });
  const action = useMutation({ mutationFn: (input: { data: BlogActionInput }) => actionFn(input), onSuccess: async (_r, vars) => {
    setConfirm(null); setError(null);
    toast.success(vars.data.action === "publish" ? "Article published." : vars.data.action === "unpublish" ? "Article unpublished. The draft is kept." : "Article deleted.");
    if (vars.data.action === "delete") { setSaved(JSON.stringify([doc, notes])); await navigate({ to: "/admin/blog" }); }
    else setLive(vars.data.action === "publish" ? new Date().toISOString() : null);
    await qc.invalidateQueries({ queryKey: ["admin", "blog"] });
    await qc.invalidateQueries({ queryKey: ["public", "blog"] });
  }, onError: (e) => { setConfirm(null); setError(e instanceof Error ? e.message : "Couldn't update this article."); } });
  const busy = save.isPending || action.isPending;
  const blocker = useBlocker({ shouldBlockFn: () => dirty && !busy, enableBeforeUnload: dirty, withResolver: true });
  useEffect(() => { if (!row && identity.id && !dirty) void navigate({ to: "/admin/blog/$id", params: { id: identity.id }, replace: true }); }, [row, identity.id, dirty, navigate]);
  useEffect(() => { if (row && !dirty) { setLive(row.publishedAt); } }, [row, dirty]);
  const update = (key: keyof BlogDoc, value: string) => setDoc((d) => ({ ...d, [key]: value }));
  const submit = () => { const parsed = blogSaveSchema.safeParse({ ...identity, doc, reviewNotes: notes }); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check the article."); return; } save.mutate({ data: parsed.data }); };
  return <>
    <Link to="/admin/blog" className="mb-4 inline-flex h-10 items-center text-link">← All articles</Link>
    <PageTitle title={row ? "Review article" : "New article"} sub="Draft content and review notes are private to staff." right={<Pill tone={live ? "good" : "plain"}>{live ? "Published version exists" : "Unpublished"}</Pill>} />
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Button variant="outline" onClick={() => setPreview((p) => !p)}>{preview ? "Edit draft" : "Preview article"}</Button>
      <Button disabled={busy || !dirty} onClick={submit}>Save draft</Button>
      <Button variant="outline" disabled={busy || dirty || !identity.id} onClick={() => setConfirm("publish")}>{live ? "Publish updated version" : "Publish article"}</Button>
      {live && <Button variant="outline" disabled={busy || dirty} onClick={() => setConfirm("unpublish")}>Unpublish</Button>}
      {identity.id && <Button variant="destructive-plain" disabled={busy || dirty} onClick={() => setConfirm("delete")}>Delete article</Button>}
      <span role="status" className="text-[13px] text-secondary-text">{busy ? "Saving…" : dirty ? "Unsaved changes · save before publishing" : "All changes saved"}</span>
    </div>
    {live && <p className="mb-4 text-[14px] text-secondary-text">Saving edits does not change the public article. Publish the updated version when ready.</p>}
    {error && <p role="alert" className="mb-4 text-destructive">{error}</p>}
    {preview ? <Card><article className="mx-auto max-w-[760px]"><p className="text-[13px] text-secondary-text">Private preview · Not a public link</p><p className="mt-5 text-[13px] font-semibold text-site-eyebrow">{doc.tag}</p><h1 className="mt-3 break-words text-[36px] font-semibold text-site-ink">{doc.title || "Untitled article"}</h1><p className="mt-4 text-site-secondary">{doc.dek}</p><BlogArticle content={doc.content} visuals={doc.visuals ?? []} sources={visualSources.data ?? row?.visualSources ?? {}} /></article></Card> : <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-4">
      <Card><div className="grid gap-4 sm:grid-cols-2">{([ ["title", "Article title"], ["slug", "URL slug"], ["tag", "Category"], ["seoTitle", "Search title"] ] as const).map(([key, label]) => <label key={key} className="min-w-0 text-[14px] font-medium">{label}<Input className="mt-2" value={doc[key]} disabled={busy} onChange={(e) => update(key, e.target.value)} /></label>)}</div><label className="mt-4 block text-[14px] font-medium">Description<Textarea className="mt-2" value={doc.dek} disabled={busy} onChange={(e) => update("dek", e.target.value)} /></label></Card>
      <Card><label className="block text-[14px] font-medium">Article content (Markdown)<Textarea className="mt-2 min-h-[480px] font-mono text-[14px]" value={doc.content} disabled={busy} onChange={(e) => update("content", e.target.value)} /></label><p className="mt-2 text-[12px] text-secondary-text">Use ## for headings, **bold**, lists and links. Add images with Article visuals below. Raw HTML and Markdown image embeds are not displayed.</p></Card>
      <BlogVisualEditor articleId={identity.id} content={doc.content} visuals={doc.visuals ?? []} onChange={(visuals) => setDoc((d) => ({ ...d, visuals }))} disabled={busy} />
      <Card><label className="block text-[14px] font-medium">Private editorial notes<Textarea className="mt-2 min-h-32" value={notes} disabled={busy} onChange={(e) => setNotes(e.target.value)} /></label><p className="mt-2 text-[12px] text-secondary-text">These notes are never included in the public article.</p></Card>
    </form>}
    <AlertDialog open={!!confirm} onOpenChange={(open) => { if (!open && !busy) setConfirm(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm === "publish" ? "Publish this article?" : confirm === "unpublish" ? "Unpublish this article?" : "Delete this article?"}</AlertDialogTitle><AlertDialogDescription>{confirm === "publish" ? "The saved article will be visible to visitors on the public blog using the updated website. Private editorial notes will stay private." : confirm === "unpublish" ? "Remove the public version and keep the draft for further review." : "Permanently remove the draft and any published version. This cannot be undone."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={(e) => { e.preventDefault(); if (identity.id && identity.updatedAt && confirm) action.mutate({ data: { id: identity.id, updatedAt: identity.updatedAt, action: confirm } }); }}>{confirm === "publish" ? "Publish now" : confirm === "unpublish" ? "Unpublish now" : "Delete permanently"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <AlertDialog open={blocker.status === "blocked"}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Leave without saving?</AlertDialogTitle><AlertDialogDescription>Your unsaved article changes will be lost.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel onClick={() => blocker.reset?.()}>Keep editing</AlertDialogCancel><AlertDialogAction onClick={() => blocker.proceed?.()}>Leave without saving</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
