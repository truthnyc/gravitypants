import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminDeleteEmailTemplate, adminListEmailTemplates, adminSaveEmailTemplate, type MarketingTemplate } from "@/lib/stillframe/admin.functions";
import { HTML_MAX_CHARS, prepareEmailHtml } from "@/lib/stillframe/marketing-html";
import { EmailPreviewFrames } from "./EmailPreviewFrames";

type Draft = { id?: string; name: string; subject: string; html: string };
const msg = (e: unknown) => e instanceof Error ? e.message : "Something went wrong.";

/** Staff-only saved HTML email templates: create, edit, duplicate, delete. */
export function MarketingTemplates() {
  const qc = useQueryClient();
  const listFn = useServerFn(adminListEmailTemplates), saveFn = useServerFn(adminSaveEmailTemplate), delFn = useServerFn(adminDeleteEmailTemplate);
  const list = useQuery({ queryKey: ["admin", "email-templates"], queryFn: () => listFn() });
  const [editing, setEditing] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<MarketingTemplate | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "email-templates"] });
  const save = useMutation({ mutationFn: (d: Draft) => saveFn({ data: d }), onSuccess: () => { setEditing(null); void refresh(); } });
  const del = useMutation({ mutationFn: (id: string) => delFn({ data: { id } }), onSuccess: () => { setDeleting(null); void refresh(); } });
  const prepared = editing ? prepareEmailHtml(editing.html) : null;
  return <section className="mt-10 border-t border-border pt-6" aria-label="Email templates">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Email templates</h2><p className="text-sm text-secondary-text">Saved HTML for introductions and marketing emails. Scripts and unsafe content are removed on save.</p></div>
      <Button variant="outline" size="sm" onClick={() => { save.reset(); setEditing({ name: "", subject: "", html: "" }); }}><Plus className="size-4" strokeWidth={1.7} />New template</Button>
    </div>
    {list.isPending && <p role="status" className="text-sm text-secondary-text">Loading templates…</p>}
    {list.error && <p role="alert" className="text-sm text-destructive">{msg(list.error)}</p>}
    {list.data?.length === 0 && <p className="text-sm text-secondary-text">No templates yet.</p>}
    {!!list.data?.length && <ul className="divide-y divide-border border-y border-border">{list.data.map((t) =>
      <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0"><p className="truncate text-sm font-medium">{t.name}</p><p className="truncate text-xs text-secondary-text">{t.subject || "No subject"} · <span className="tabular-nums">updated {new Date(t.updated_at).toLocaleDateString()}</span></p></div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" aria-label={`Edit ${t.name}`} onClick={() => { save.reset(); setEditing({ id: t.id, name: t.name, subject: t.subject, html: t.html }); }}><Pencil className="size-4" strokeWidth={1.7} />Edit</Button>
          <Button variant="ghost" size="sm" aria-label={`Duplicate ${t.name}`} disabled={save.isPending} onClick={() => save.mutate({ name: `${t.name} copy`.slice(0, 120), subject: t.subject, html: t.html })}><Copy className="size-4" strokeWidth={1.7} />Duplicate</Button>
          <Button variant="ghost" size="sm" aria-label={`Delete ${t.name}`} onClick={() => { del.reset(); setDeleting(t); }}><Trash2 className="size-4" strokeWidth={1.7} />Delete</Button>
        </div>
      </li>)}</ul>}
    {save.error && !editing && <p role="alert" className="mt-2 text-sm text-destructive">{msg(save.error)}</p>}
    <Dialog open={!!editing} onOpenChange={(o) => { if (!o && !save.isPending) setEditing(null); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-lg">
        <DialogHeader><DialogTitle>{editing?.id ? "Edit template" : "New template"}</DialogTitle><DialogDescription>Use {"{{first_name}}"}, {"{{brand_name}}"}, {"{{reel_link}}"} and {"{{sender_name}}"} for details filled in at sending.</DialogDescription></DialogHeader>
        {editing && <div className="space-y-3">
          <label className="block text-sm font-medium">Name<Input className="mt-2 bg-card" value={editing.name} maxLength={120} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></label>
          <label className="block text-sm font-medium">Subject · optional<Input className="mt-2 bg-card" value={editing.subject} maxLength={200} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} /></label>
          <label className="block text-sm font-medium">HTML<Textarea className="mt-2 min-h-40 bg-card font-mono text-xs" value={editing.html} maxLength={HTML_MAX_CHARS} onChange={(e) => setEditing({ ...editing, html: e.target.value })} /></label>
          {prepared?.errors.map((m) => <p key={m} role="alert" className="text-sm text-destructive">{m}</p>)}
          {prepared?.warnings.map((m) => <p key={m} className="text-xs text-secondary-text">{m}</p>)}
          {editing.html.trim() && prepared && <EmailPreviewFrames html={prepared.html} title="Template preview" />}
          {save.error && <p role="alert" className="text-sm text-destructive">{msg(save.error)}</p>}
        </div>}
        <DialogFooter className="gap-2"><Button variant="outline" disabled={save.isPending} onClick={() => setEditing(null)}>Cancel</Button>
          <Button disabled={save.isPending || !editing?.name.trim() || !editing?.html.trim() || !!prepared?.errors.length} onClick={() => editing && save.mutate(editing)}>{save.isPending && <Loader2 className="size-4 animate-spin" />}Save template</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={!!deleting} onOpenChange={(o) => { if (!o && !del.isPending) setDeleting(null); }}>
      <DialogContent className="rounded-lg"><DialogHeader><DialogTitle>Delete “{deleting?.name}”?</DialogTitle><DialogDescription>Emails already sent aren’t affected. This can’t be undone.</DialogDescription></DialogHeader>
        {del.error && <p role="alert" className="text-sm text-destructive">{msg(del.error)}</p>}
        <DialogFooter className="gap-2"><Button variant="outline" disabled={del.isPending} onClick={() => setDeleting(null)}>Cancel</Button><Button variant="destructive" disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>{del.isPending && <Loader2 className="size-4 animate-spin" />}Delete</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </section>;
}
