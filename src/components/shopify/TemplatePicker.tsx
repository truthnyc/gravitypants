import { useState } from "react";

export type ShopifyTemplateCard = { id: string; name: string; thumbnail_url: string | null };

function Thumbnail({ template }: { template: ShopifyTemplateCard }) {
  const [failed, setFailed] = useState(false);
  return <div className="mb-2 flex aspect-[9/16] items-center justify-center overflow-hidden rounded-sm bg-canvas">
    {template.thumbnail_url && !failed
      ? <img src={template.thumbnail_url} alt="" width={180} height={320} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-contain" />
      : <span className="px-2 text-center text-xs text-muted-foreground">Preview unavailable</span>}
  </div>;
}

export function TemplatePicker({ templates, selected, busy, onSelect }: { templates: ShopifyTemplateCard[]; selected: string | null; busy: boolean; onSelect: (id: string) => void }) {
  return <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
    {templates.map((t) => <li key={t.id}>
      <button type="button" disabled={busy} onClick={() => onSelect(t.id)} aria-pressed={selected === t.id}
        className="w-full rounded-sm border border-border p-2 text-left text-sm aria-pressed:border-primary disabled:opacity-60">
        <Thumbnail key={t.thumbnail_url} template={t} />
        <span className="block break-words">{t.name}</span>
      </button>
    </li>)}
  </ul>;
}