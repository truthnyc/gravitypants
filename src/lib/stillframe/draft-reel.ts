import { factsSupported, unsafeBriefCopy, type KitBrief } from "./kit-brief";
import { ANCHORS } from "@/render/renderFrame";
import { dropBanned } from "./kit-style";
import { setFrameText, textAt } from "./frame-text";
import type { EditorDoc } from "./data";
import type { Frame } from "./types";

/** "Draft this reel": pure rules shared by the server (cleaning AI output) and the editor (applying + fitting). */
export const DRAFT_MAX_PHOTOS = 12;
export const DRAFT_VARIANTS = 3;

export type DraftFrame = { photo: number; headline: string; headline_short: string; subline: string; subline_short?: string; position: string | null };
/** `sublinesDropped`: photos whose subline fit repair had to remove, shown on the draft card. */
export type DraftVariant = { name: string; frames: DraftFrame[]; sublinesDropped?: number[] };

const PRICE_OR_DEAL = /[$€£¥₹]\s?\d|\d\s?[$€£¥₹]|\d+\s?%|\b(sale|discount(ed)?|coupon|promo|percent|bogo|clearance|\d+\s?off)\b/i;

/** A line making a price, discount or deal claim, unless the user already wrote it. */
export function inventsDeal(line: string, userText: string[]): boolean {
  if (!PRICE_OR_DEAL.test(line)) return false;
  const own = userText.join(" ").toLowerCase();
  return !own.includes(line.trim().toLowerCase());
}

type BriefContext = { brief: KitBrief | null; note: string; photos?: boolean[] };
function cleanLine(raw: unknown, maxWords: number, banned: string[] | null | undefined, userText: string[], context?: BriefContext): string {
  const line = String(raw ?? "").replace(/["“”#]/g, "").replace(/\s+/g, " ").trim();
  if (!line || line.split(" ").length > maxWords + (context ? 0 : 2)) return "";
  if (context ? unsafeBriefCopy(line, context.brief, context.note) : inventsDeal(line, userText)) return "";
  return dropBanned([line], banned)[0] ?? "";
}

/** Validates AI variants: a full photo order, known anchors, short lines, banned words and invented deals removed. */
export function cleanVariants(raw: unknown, photoCount: number, banned: string[] | null | undefined, userText: string[], context?: BriefContext): DraftVariant[] {
  const list = (raw as { variants?: unknown })?.variants;
  if (!Array.isArray(list)) return [];
  const out: DraftVariant[] = [];
  for (const v of list.slice(0, DRAFT_VARIANTS)) {
    const frames = Array.isArray((v as { frames?: unknown })?.frames) ? (v as { frames: unknown[] }).frames : [];
    const seen = new Set<number>();
    const cleaned: DraftFrame[] = [];
    for (const f of frames) {
      const o = f as Record<string, unknown>;
      const photo = Number(o["photo"]);
      if (!Number.isInteger(photo) || photo < 1 || photo > photoCount || seen.has(photo)) continue;
      seen.add(photo);
      if (context?.photos && !factsSupported(o["facts"], context.brief, context.note, context.photos[photo - 1] === true)) { cleaned.push({photo,headline:"",headline_short:"",subline:"",position:null}); continue; }
      const pos = String(o["position"] ?? "");
      const short = cleanLine(o["headline_short"], 4, banned, userText, context);
      cleaned.push({
        photo,
        // A headline dropped by the guardrails falls back to its clean short version.
        headline: cleanLine(o["headline"], 6, banned, userText, context) || short,
        headline_short: short,
        subline: cleanLine(o["subline"], 10, banned, userText, context) || cleanLine(o["subline_short"], 6, banned, userText, context),
        subline_short: cleanLine(o["subline_short"], 6, banned, userText, context),
        position: (ANCHORS as string[]).includes(pos) ? pos : null,
      });
    }
    // Any photo the AI skipped keeps its place at the end with no new text.
    for (let p = 1; p <= photoCount; p++) if (!seen.has(p)) cleaned.push({ photo: p, headline: "", headline_short: "", subline: "", position: null });
    if (cleaned.some((c) => c.headline || c.subline)) out.push({ name: String((v as { name?: unknown })?.name ?? "").trim().slice(0, 40) || `Draft ${out.length + 1}`, frames: cleaned });
  }
  return out;
}

/**
 * Applies one variant: photo order, text and text position. Photo crop/framing, styles, colours,
 * animation, pace and logo are untouched. Text the user wrote stays unless `replaceText`.
 */
export function applyDraftToDoc(doc: EditorDoc, variant: DraftVariant, opts: { replaceText: boolean }): EditorDoc {
  const main = doc.project?.primary_format ?? "9:16";
  const sizes = doc.project?.formats ?? [];
  const n = Math.min(doc.frames.length, DRAFT_MAX_PHOTOS);
  const head = doc.frames.slice(0, n);
  const tail = doc.frames.slice(n);
  const used = new Set<number>();
  const ordered: Frame[] = [];
  for (const d of variant.frames) {
    const src = head[d.photo - 1];
    if (!src || used.has(d.photo)) continue;
    used.add(d.photo);
    // "Own text" is what the main size shows; a stored placeholder never counts.
    const keepH = !opts.replaceText && !!textAt(src, main, "headline").trim();
    const keepS = !opts.replaceText && !!textAt(src, main, "subline").trim();
    let next: Frame = src;
    if (!keepH && (src.headline || d.headline)) next = setFrameText({ ...next, headline: next.headline ?? {} }, main, main, "headline", d.headline, sizes);
    if (!keepS && (src.subline || d.subline)) next = setFrameText({ ...next, subline: next.subline ?? { keep_under_headline: true } }, main, main, "subline", d.subline, sizes);
    if (d.position && next.headline) {
      const overrides = Object.fromEntries(Object.entries(next.format_overrides ?? {}).map(([f, own]) => [f, own?.headline ? { ...own, headline: { ...own.headline, position: d.position! } } : own]));
      next = { ...next, headline: { ...next.headline, position: d.position }, ...(next.format_overrides ? { format_overrides: overrides as NonNullable<Frame["format_overrides"]> } : {}) };
    }
    ordered.push(next);
  }
  head.forEach((f, i) => { if (!used.has(i + 1)) ordered.push(f); });
  const frames = [...ordered, ...tail].map((f, i) => ({ ...f, sort_order: i }));
  return { ...doc, frames };
}

/** Shortens a line at a word boundary to at most `words` words. */
export function trimWords(line: string, words: number): string {
  const parts = line.trim().split(/\s+/).filter(Boolean);
  return parts.length <= words ? line.trim() : parts.slice(0, words).join(" ").replace(/[,;:\u2014-]+$/, "");
}

/**
 * Runs the editor's fit check on a drafted reel and repairs frames that don't fit at any size:
 * shorter headline, then shorter subline, then no subline, then no new text. `check` returns frame indexes with problems.
 */
export function fitDraft(doc: EditorDoc, variant: DraftVariant, opts: { replaceText: boolean }, check: (d: EditorDoc) => number[]): { variant: DraftVariant; doc: EditorDoc } | null {
  let v: DraftVariant = { ...variant, frames: variant.frames.map((f) => ({ ...f })) };
  const original = new Map(variant.frames.map((f) => [f.photo, f.subline]));
  const before = new Set(check(doc).map((i) => doc.frames[i]?.id));
  const done = (): DraftVariant => {
    const dropped = v.frames.filter((f) => original.get(f.photo) && !f.subline).map((f) => f.photo).sort((x, y) => x - y);
    return { ...v, sublinesDropped: dropped };
  };
  for (let step = 0; step < 4; step++) {
    const drafted = applyDraftToDoc(doc, v, opts);
    // Only problems the draft introduced count; existing ones are the user's to fix.
    const bad = check(drafted).filter((i) => !before.has(drafted.frames[i]?.id));
    if (!bad.length) return v.frames.some((f) => f.headline || f.subline) ? { variant: done(), doc: drafted } : null;
    const badPhotos = new Set(bad.map((i) => v.frames[i]?.photo));
    v = { ...v, frames: v.frames.map((f) => {
      if (!badPhotos.has(f.photo)) return f;
      if (step === 0 && f.headline_short && f.headline_short !== f.headline) return { ...f, headline: f.headline_short };
      if (step <= 1 && f.subline) {
        const shorter = f.subline_short && f.subline_short !== f.subline ? f.subline_short : trimWords(f.subline, Math.max(3, f.subline.split(/\s+/).length - 3));
        if (shorter && shorter !== f.subline) return { ...f, subline: shorter, subline_short: "" };
      }
      if (step <= 2 && f.subline) return { ...f, subline: "" };
      return { ...f, headline: "", headline_short: "", subline: "" };
    }) };
  }
  const drafted = applyDraftToDoc(doc, v, opts);
  const still = check(drafted).filter((i) => !before.has(drafted.frames[i]?.id));
  if (still.length || !v.frames.some((f) => f.headline || f.subline)) return null;
  return { variant: done(), doc: drafted };
}
