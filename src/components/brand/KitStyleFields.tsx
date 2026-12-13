import { useState } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PositionGrid } from "@/components/editor/Inspector";
import { KIT_FORMATS, VOICE_LIMITS } from "@/lib/stillframe/kit-style";
import type { Format, KitStyle, KitTextStyle, KitVoice } from "@/lib/stillframe/types";
import { cn } from "@/lib/utils";

const ANY = "__any";
const WEIGHTS = [300, 400, 500, 600, 700, 800];
const ANIMS: { v: NonNullable<KitTextStyle["animation"]>; l: string }[] = [
  { v: "none", l: "None" }, { v: "fade", l: "Fade" }, { v: "rise", l: "Rise" }, { v: "pop", l: "Pop" }, { v: "typewriter", l: "Typewriter" },
];
const TRANSITIONS = [["cut", "Cut"], ["fade", "Fade"], ["slide", "Slide"], ["zoom", "Zoom"], ["wipe", "Wipe"], ["dip_black", "Dip to black"]] as const;

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <details className="group mt-4 rounded-sm border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2">
        <span><span className="block text-[13px] font-medium">{title}</span><span className="block text-[11px] text-secondary-text">{hint}</span></span>
        <ChevronDown className="size-4 text-icon transition-transform group-open:rotate-180" strokeWidth={1.7} />
      </summary>
      <div className="space-y-3 border-t border-border p-3">{children}</div>
    </details>
  );
}

function Pick<T extends string | number>({ label, value, options, onChange }: { label: string; value: T | null | undefined; options: [T, string][]; onChange: (v: T | null) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 text-[12px]">
      <span className="text-secondary-text">{label}</span>
      <select className="h-9 rounded-sm border border-border bg-card px-2 text-[14px]" value={value == null ? ANY : String(value)}
        onChange={(e) => { const v = e.target.value; onChange(v === ANY ? null : (options.find(([o]) => String(o) === v)?.[0] ?? null)); }}>
        <option value={ANY}>Reel decides</option>
        {options.map(([o, l]) => <option key={String(o)} value={String(o)}>{l}</option>)}
      </select>
    </label>
  );
}

function TextStyle({ label, t, onChange }: { label: string; t: KitTextStyle; onChange: (t: KitTextStyle) => void }) {
  const set = (p: Partial<KitTextStyle>) => onChange({ ...t, ...p });
  return (
    <div className="space-y-2">
      <div className="text-[12px] font-medium">{label}</div>
      <Pick label="Weight" value={t.weight} options={WEIGHTS.map((w) => [w, String(w)])} onChange={(v) => set({ weight: v })} />
      <Pick label="Size" value={t.size} options={[["s", "Small"], ["m", "Medium"], ["l", "Large"]]} onChange={(v) => set({ size: v })} />
      <Pick label="All caps" value={t.all_caps == null ? null : t.all_caps ? "on" : "off"} options={[["on", "On"], ["off", "Off"]]} onChange={(v) => set({ all_caps: v == null ? null : v === "on" })} />
      <Pick label="Letter spacing" value={t.letter_spacing} options={[[0, "Normal"], [5, "Slightly wide"], [10, "Wide"], [20, "Very wide"]]} onChange={(v) => set({ letter_spacing: v })} />
      <Pick label="Alignment" value={t.align} options={[["left", "Left"], ["center", "Center"], ["right", "Right"]]} onChange={(v) => set({ align: v })} />
      <Pick label="Animation" value={t.animation} options={ANIMS.map((a) => [a.v, a.l])} onChange={(v) => set({ animation: v })} />
    </div>
  );
}

export function KitStyleFields({ style, voice, onStyle, onVoice }: { style: KitStyle | null | undefined; voice: KitVoice | null | undefined; onStyle: (s: KitStyle) => void; onVoice: (v: KitVoice) => void }) {
  const s = style ?? {};
  const v = voice ?? {};
  const [word, setWord] = useState("");
  const set = (p: Partial<KitStyle>) => onStyle({ ...s, ...p });
  const examples = v.examples ?? [];
  const banned = v.banned ?? [];
  const addWord = () => {
    const w = word.trim().slice(0, VOICE_LIMITS.word);
    if (w && !banned.includes(w) && banned.length < VOICE_LIMITS.banned) onVoice({ ...v, banned: [...banned, w] });
    setWord("");
  };
  return (
    <>
      <Section title="Text style" hint="Headline and subline look for new reels">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextStyle label="Headline" t={s.headline ?? {}} onChange={(t) => set({ headline: t })} />
          <TextStyle label="Subline" t={s.subline ?? {}} onChange={(t) => set({ subline: t })} />
        </div>
      </Section>

      <Section title="Layout and motion" hint="Colours, positions, pace and transitions">
        <label className="flex min-h-11 items-center justify-between gap-3 text-[13px]">
          Only allow kit colours for text
          <Switch checked={Boolean(s.colors_allowed)} onCheckedChange={(c) => set({ colors_allowed: c })} />
        </label>
        {s.colors_allowed && (
          <div className="flex gap-4 text-[13px]">
            <label className="flex items-center gap-2"><Switch checked={Boolean(s.include_white)} onCheckedChange={(c) => set({ include_white: c })} /> Plus white</label>
            <label className="flex items-center gap-2"><Switch checked={Boolean(s.include_black)} onCheckedChange={(c) => set({ include_black: c })} /> Plus black</label>
          </div>
        )}
        <div>
          <div className="mb-2 text-[12px] text-secondary-text">Headline position for each size</div>
          <div className="flex flex-wrap gap-3">
            {KIT_FORMATS.map((f: Format) => (
              <div key={f} className="space-y-1">
                <PositionGrid value={s.positions?.[f] ?? ""} color="var(--accent-blue)" onChange={(a) => set({ positions: { ...(s.positions ?? {}), [f]: s.positions?.[f] === a ? undefined : a } })} />
                <div className="text-center text-[11px] text-secondary-text nums">{f}</div>
              </div>
            ))}
          </div>
        </div>
        <Pick label="Subline stays with headline" value={s.subline_with_headline == null ? null : s.subline_with_headline ? "on" : "off"} options={[["on", "Yes"], ["off", "No"]]} onChange={(x) => set({ subline_with_headline: x == null ? null : x === "on" })} />
        <Pick label="Pace" value={s.pace} options={[["relaxed", "Relaxed"], ["standard", "Standard"], ["fast", "Fast"]]} onChange={(x) => set({ pace: x })} />
        <Pick label="Transition" value={s.transition} options={TRANSITIONS.map(([a, b]) => [a, b])} onChange={(x) => set({ transition: x })} />
      </Section>

      <Section title="Voice" hint="Guides the suggested headlines and sublines">
        <label className="block space-y-1.5">
          <span className="text-[12px] text-secondary-text">Tone</span>
          <Textarea value={v.tone ?? ""} maxLength={VOICE_LIMITS.tone} rows={2} placeholder="Warm, quietly confident, never pushy" onChange={(e) => onVoice({ ...v, tone: e.target.value })} className="text-[16px] lg:text-[14px]" />
        </label>
        <div className="space-y-1.5">
          <span className="text-[12px] text-secondary-text nums">Example lines ({examples.length} of {VOICE_LIMITS.examples})</span>
          {examples.map((e, i) => (
            <div key={i} className="flex items-center gap-1">
              <Input value={e} maxLength={VOICE_LIMITS.example} onChange={(ev) => onVoice({ ...v, examples: examples.map((x, j) => (j === i ? ev.target.value : x)) })} className="h-11 text-[16px] lg:text-[14px]" />
              <button type="button" aria-label="Remove example" onClick={() => onVoice({ ...v, examples: examples.filter((_, j) => j !== i) })} className="flex size-11 items-center justify-center text-icon"><X className="size-3.5" strokeWidth={1.7} /></button>
            </div>
          ))}
          {examples.length < VOICE_LIMITS.examples && (
            <button type="button" onClick={() => onVoice({ ...v, examples: [...examples, ""] })} className="flex h-11 items-center gap-1.5 text-[13px] font-medium text-link"><Plus className="size-4" strokeWidth={1.7} /> Add example</button>
          )}
        </div>
        <div className="space-y-1.5">
          <span className="text-[12px] text-secondary-text">Words never to use</span>
          <div className="flex flex-wrap gap-1.5">
            {banned.map((w) => (
              <span key={w} className="flex h-9 items-center gap-1 rounded-lg bg-control-fill pl-2.5 text-[13px]">
                {w}
                <button type="button" aria-label={`Remove ${w}`} onClick={() => onVoice({ ...v, banned: banned.filter((x) => x !== w) })} className="flex size-9 items-center justify-center text-icon"><X className="size-3.5" strokeWidth={1.7} /></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={word} placeholder="e.g. cheap" onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addWord(); } }} className={cn("h-11 text-[16px] lg:text-[14px]")} />
            <button type="button" onClick={addWord} className="h-11 shrink-0 rounded-lg bg-control-fill px-3 text-[13px] font-medium text-link">Add</button>
          </div>
        </div>
      </Section>
    </>
  );
}
