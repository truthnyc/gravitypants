import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { briefLength, type KitBrief } from "@/lib/stillframe/kit-brief";

export function CreativeBriefFields({ brief, onChange }: { brief?: KitBrief | null | undefined; onChange: (b: KitBrief) => void }) {
  const b = brief ?? {};
  const count = briefLength(b);
  return <details className="mt-4 border-t border-ap-hairline pt-4">
    <summary className="cursor-pointer text-[15px] font-semibold text-ap-ink">Creative brief</summary>
    <div className="mt-3 space-y-3">
      {([['makes','What the brand makes or sells'],['audience','Who it is for'],['cta','Usual call to action']] as const).map(([key,label]) => <label key={key} className="block space-y-1 text-[13px] text-ap-body"><span>{label}</span><Input value={b[key] ?? ''} onChange={e => onChange({...b,[key]:e.target.value})} className="text-[16px]" /></label>)}
      <label className="block space-y-1 text-[13px] text-ap-body"><span>Key messages · up to five, one per line</span><Textarea value={(b.messages ?? []).join('\n')} onChange={e => onChange({...b,messages:e.target.value.split('\n')})} className="text-[16px]" /></label>
      <label className="block space-y-1 text-[13px] text-ap-body"><span>Claims never to make · one per line</span><Textarea value={(b.never_claim ?? []).join('\n')} onChange={e => onChange({...b,never_claim:e.target.value.split('\n')})} className="text-[16px]" /></label>
      <p role={count > 1500 || (b.messages?.length ?? 0) > 5 ? 'alert' : undefined} className="text-[13px] tabular-nums text-ap-muted">{count} / 1,500{count > 1500 ? ' · Shorten the brief before saving.' : ''}{(b.messages?.length ?? 0) > 5 ? ' · Use no more than five key messages.' : ''}</p>
    </div>
  </details>;
}
