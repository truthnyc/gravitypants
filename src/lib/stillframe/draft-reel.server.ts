import { BRIEF_RULES, FACT_SCHEMA, FACT_RULES, briefPromptBlock, type KitBrief } from "./kit-brief";
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { ANCHORS } from "@/render/renderFrame";
import { cleanVariants, DRAFT_VARIANTS, type DraftVariant } from "./draft-reel";
import type { KitVoice } from "./types";

export type DraftSubject = {
  brand: string;
  brief?: KitBrief | null;
  note?: string;
  format: string;
  photos: { url: string | null; headline: string; subline: string }[];
  voice: KitVoice | null;
};

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["variants"],
  properties: {
    variants: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "frames"],
        properties: {
          name: { type: "string" },
          frames: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["photo", "headline", "headline_short", "subline", "subline_short", "position"],
              properties: {
                photo: { type: "integer" },
                headline: { type: "string" },
                headline_short: { type: "string" },
                subline: { type: "string" },
                subline_short: { type: "string" },
                position: { type: "string", enum: ANCHORS as string[] },
              },
            },
          },
        },
      },
    },
  },
} as const;

/** Thrown with a message the editor can show as-is. */
export class DraftError extends Error {}

/** One AI pass: three drafted stories (order, lines, text position) for the reel's photos. */
export async function draftReelCopy(s: DraftSubject): Promise<DraftVariant[]> {
  const grounded = !!(s.brief || s.note);
  const frameSchema = SCHEMA.properties.variants.items.properties.frames.items;
  const schema = grounded ? { ...SCHEMA, properties: { variants: { ...SCHEMA.properties.variants, items: { ...SCHEMA.properties.variants.items, properties: { ...SCHEMA.properties.variants.items.properties, frames: { ...SCHEMA.properties.variants.items.properties.frames, items: { ...frameSchema, required: [...frameSchema.required, "facts"], properties: { ...frameSchema.properties, facts: FACT_SCHEMA } } } } } } } } : SCHEMA;
  const instructions = [
    ...(grounded ? [BRIEF_RULES, FACT_RULES] : []),
    "You plan a short social video ad made of the attached product photos, shown one after another.",
    `Write ${DRAFT_VARIANTS} different drafts. Each draft lists every photo once, in the order that tells the best short story (open strong, end on the clearest product shot).`,
    "Per photo: a headline of 2 to 6 words, headline_short (2 to 4 words, same idea, for small sizes), a subline of 4 to 10 words for every photo that adds to the headline, subline_short (3 to 6 words, same idea, for small sizes), and the position for the text: the one of the nine anchors where the photo is plainest (sky, wall, empty table), never over the product or a face.",
    "The lines across a draft read as one story, without repeating words. Plain, warm, confident. No emoji, no hashtags, no quotation marks.",
    "Never mention prices, discounts, sales, percentages, materials, awards or any fact not visible in the photos or given below. Only describe what is visible or already written.",
    s.voice?.tone ? `Brand tone: ${s.voice.tone}` : "",
    s.voice?.examples?.length ? `Lines in this brand's voice (match the voice, don't copy them): ${s.voice.examples.join(" | ")}` : "",
    s.voice?.banned?.length ? `Never use these words: ${s.voice.banned.join(", ")}.` : "",
    "If a photo already has text, keep its meaning in the story and write around it.",
    "Give each draft a 1 to 3 word name describing its angle.",
  ].filter(Boolean).join("\n");
  const content: ({ type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "low" })[] = [
    { type: "input_text", text: `Brand: ${s.brand || "the brand"}\nMain ad size: ${s.format}\nPhotos: ${s.photos.length}` },
  ];
  if (s.brief || s.note) content.push({ type: "input_text", text: briefPromptBlock(s.brief, s.note) });
  s.photos.forEach((p, i) => {
    const own = [p.headline && `headline "${p.headline}"`, p.subline && `subline "${p.subline}"`].filter(Boolean).join(", ");
    content.push({ type: "input_text", text: `Photo ${i + 1}${own ? ` (already has ${own})` : ""}${p.url ? "" : " (no photo, colour background)"}:` });
    if (p.url) content.push({ type: "input_image", image_url: p.url, detail: "low" });
  });
  let text = "";
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions,
      input: [{ role: "user", content }],
      reasoning: { effort: "low" },
      text: { format: { type: "json_schema", name: "reel_drafts", schema: schema as unknown as Record<string, unknown>, strict: true } },
    });
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
      if (event.type === "response.refusal.delta" || event.type === "response.incomplete") throw new DraftError("Couldn't draft this reel right now. Please try again.");
    }
  } catch (e) {
    if (e instanceof DraftError) throw e;
    if (e instanceof GatewayError) {
      console.error("Draft reel AI", e.code, e.httpStatus, e.ids);
      if (e.httpStatus === 402) throw new DraftError("Drafting is out of AI credits right now. Please try again later.");
      if (e.httpStatus === 429) throw new DraftError("Drafting is busy. Wait a minute and try again.");
    } else console.error("Draft reel", e);
    throw new DraftError("Couldn't draft this reel right now. Please try again.");
  }
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  const userText = s.photos.flatMap((p) => [p.headline, p.subline]).filter(Boolean);
  return cleanVariants(parsed, s.photos.length, s.voice?.banned, userText, s.brief || s.note ? { brief: s.brief ?? null, note: s.note ?? "", photos: s.photos.map(p => !!p.url) } : undefined);
}
