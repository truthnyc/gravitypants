import { useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminListEmailTemplates } from "@/lib/stillframe/admin.functions";
import { HTML_MAX_CHARS, MERGE_FIELDS, fillMergeFields, mergeFieldsIn, prepareEmailHtml, unfilledFields, type MergeField, type MergeValues } from "@/lib/stillframe/marketing-html";

export type ContentKind = "standard" | "custom" | "template";
export type HtmlContent = { kind: ContentKind; raw: string; templateId: string; values: MergeValues };
export const FIELD_LABEL: Record<MergeField, string> = { first_name: "First name", brand_name: "Brand name", reel_link: "Reel link", sender_name: "Sender name" };

/** What the senders need: filled HTML (or null for Standard), the fields still empty and blocking problems. */
export function useHtmlContent(c: HtmlContent) {
  return useMemo(() => {
    if (c.kind === "standard" || !c.raw.trim()) return { html: null as string | null, unfilled: [] as MergeField[], used: [] as MergeField[], errors: c.kind === "standard" ? [] : ["Add the email's HTML first."], warnings: [] as string[] };
    const prepared = prepareEmailHtml(c.raw);
    return { html: fillMergeFields(prepared.html, c.values), unfilled: unfilledFields(prepared.html, c.values), used: mergeFieldsIn(prepared.html).known, errors: prepared.errors, warnings: prepared.warnings };
  }, [c]);
}

export function MarketingHtmlEditor({ value, onChange, disabled }: { value: HtmlContent; onChange: (v: HtmlContent) => void; disabled?: boolean }) {
  const listFn = useServerFn(adminListEmailTemplates);
  const templates = useQuery({ queryKey: ["admin", "email-templates"], queryFn: () => listFn(), enabled: value.kind === "template" });
  const file = useRef<HTMLInputElement>(null);
  const state = useHtmlContent(value);
  const set = (patch: Partial<HtmlContent>) => onChange({ ...value, ...patch });
  return <div className="space-y-3">
    <div role="tablist" aria-label="Email content" className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-control-fill p-1">
      {([["standard", "Standard"], ["custom", "Custom HTML"], ["template", "Saved template"]] as const).map(([k, label]) =>
        <Button key={k} role="tab" aria-selected={value.kind === k} variant={value.kind === k ? "outline" : "ghost"} size="sm" disabled={disabled} onClick={() => set({ kind: k })}>{label}</Button>)}
    </div>
    {value.kind === "standard" && <p className="text-xs text-secondary-text">Uses the draft above in the branded letterhead.</p>}
    {value.kind === "custom" && <div className="space-y-2">
      <Textarea aria-label="Email HTML" className="min-h-40 bg-card font-mono text-xs" value={value.raw} maxLength={HTML_MAX_CHARS} disabled={disabled} placeholder="<p>Hi {{first_name}},</p>" onChange={(e) => set({ raw: e.target.value })} />
      <input ref={file} type="file" accept=".html,.htm,text/html" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ raw: (await f.text()).slice(0, HTML_MAX_CHARS) }); e.target.value = ""; }} />
      <Button variant="outline" size="sm" disabled={disabled} onClick={() => file.current?.click()}><Upload className="size-4" strokeWidth={1.7} />Upload .html file</Button>
    </div>}
    {value.kind === "template" && <label className="block text-sm font-medium">Template
      <Select value={value.templateId} disabled={disabled || !templates.data?.length} onValueChange={(id) => { const t = templates.data?.find((x) => x.id === id); if (t) set({ templateId: id, raw: t.html }); }}>
        <SelectTrigger aria-label="Template" className="mt-2 bg-card"><SelectValue placeholder={templates.isPending ? "Loading…" : templates.data?.length ? "Choose a template" : "No saved templates yet"} /></SelectTrigger>
        <SelectContent>{templates.data?.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}</SelectContent>
      </Select></label>}
    {value.kind !== "standard" && <>
      <p className="text-xs text-secondary-text">Merge fields: {MERGE_FIELDS.map((f) => `{{${f}}}`).join(" · ")}</p>
      {state.used.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{state.used.map((f) =>
        <label key={f} className="block text-sm font-medium">{FIELD_LABEL[f]}{state.unfilled.includes(f) && <span className="font-normal text-destructive"> · needed</span>}
          <Input className="mt-2 bg-card" value={value.values[f] ?? ""} maxLength={f === "reel_link" ? 500 : 120} disabled={disabled} placeholder={f === "reel_link" ? "https://" : ""} onChange={(e) => set({ values: { ...value.values, [f]: e.target.value } })} /></label>)}</div>}
      {[...state.errors, ...(state.unfilled.length ? [`Fill in ${state.unfilled.map((f) => FIELD_LABEL[f]).join(", ")} before sending.`] : [])].map((m) => <p key={m} role="alert" className="text-sm text-destructive">{m}</p>)}
      {state.warnings.map((m) => <p key={m} className="flex items-start gap-2 text-xs text-secondary-text"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.7} />{m}</p>)}
    </>}
  </div>;
}
