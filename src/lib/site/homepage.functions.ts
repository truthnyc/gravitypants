import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CAROUSEL_SPEED_MAX, CAROUSEL_SPEED_MIN, carouselSpeed, DEFAULT_CONTENT, HERO_SPACE_MAX, HERO_SPACE_MIN, heroSpace, homeBannerPhotosSchema, type HomepageContent, type SitePhoto } from "./homepage";
import { REEL_PREFIX } from "./reels";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function sign(content: HomepageContent): Promise<HomepageContent> {
  const all = [...content.hero.photos, ...content.example.photos, ...(content.quote.photo ? [content.quote.photo] : [])];
  const paths = all.filter((p) => p.ref.startsWith(REEL_PREFIX)).map((p) => p.ref.slice(REEL_PREFIX.length));
  if (!paths.length) return content;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.storage.from("site-reels").createSignedUrls(paths, 60 * 60 * 24 * 7);
  const m = new Map<string, string>();
  for (const x of data ?? []) if (x.path && x.signedUrl) m.set(x.path, x.signedUrl);
  // Homepage photos get a permanent site address (served by /site-photo/*); others stay signed.
  const link = (path: string) => (/^homepage\/[0-9a-zA-Z_-]+\.(png|jpe?g|webp|gif)$/.test(path) ? `/site-photo/${path.slice(9)}` : m.get(path) ?? "");
  const fix = (ps: SitePhoto[]) => ps.map((p) => (p.ref.startsWith(REEL_PREFIX) ? { ...p, src: link(p.ref.slice(REEL_PREFIX.length)) } : p)).filter((p) => p.src !== "");
  const fixOne = (p: SitePhoto | null) => (p ? fix([p])[0] ?? null : null);
  return { hero: { ...content.hero, photos: fix(content.hero.photos) }, example: { ...content.example, photos: fix(content.example.photos) }, quote: { ...content.quote, photo: fixOne(content.quote.photo) }, carousel: content.carousel, exported: content.exported };
}

function merge(rows: { key: string; value: any }[] | null): HomepageContent {
  const get = (k: string) => rows?.find((r) => r.key === k)?.value ?? {};
  const hero = { ...DEFAULT_CONTENT.hero, ...get("home_hero") };
  hero.spaceTop = heroSpace(hero.spaceTop);
  hero.spaceBottom = heroSpace(hero.spaceBottom);
  const example = { ...DEFAULT_CONTENT.example, ...get("example_of_week") };
  const quote = { ...DEFAULT_CONTENT.quote, ...get("home_quote") };
  const carousel = { ...DEFAULT_CONTENT.carousel, ...get("home_carousel"), speedSeconds: carouselSpeed(get("home_carousel").speedSeconds) };
  const exported = { ...DEFAULT_CONTENT.exported, ...get("home_exported") };
  if (!Array.isArray(exported.chips)) exported.chips = DEFAULT_CONTENT.exported.chips;
  if (!hero.photos?.length) hero.photos = DEFAULT_CONTENT.hero.photos;
  if (!example.photos?.length) example.photos = DEFAULT_CONTENT.example.photos;
  return { hero, example, quote, carousel, exported };
}

/** Public: home banner + Example of the week, falling back to the bundled Purl Soho content. */
export const getHomepageContent = createServerFn({ method: "GET" }).handler(async (): Promise<HomepageContent> => {
  try {
    const { publicClient } = await import("./reels.server");
    const { data } = await publicClient().from("site_settings").select("key, value");
    return await sign(merge(data as any));
  } catch {
    return DEFAULT_CONTENT;
  }
});

async function adminDb(ctx: { supabase: any }) {
  const { data, error } = await ctx.supabase.rpc("is_platform_admin");
  if (error || data !== true) throw new Response("Not found", { status: 404 });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Admin: raw saved content (with viewable photo links) for the editor. */
export const getHomepageAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<HomepageContent> => {
    const db = await adminDb(context);
    const { data } = await db.from("site_settings").select("key, value");
    return sign(merge(data));
  });

const s = (max: number) => z.string().trim().max(max);
const photo = z.object({
  ref: z.string().max(1000).refine((u) => u.startsWith(REEL_PREFIX) || u.startsWith("/") || u.startsWith("https://"), "Bad file"),
  alt: s(200),
});
// Every banner field may be left empty; the home page hides whichever ones are.
const heroSchema = z.object({
  announcement: s(120), announcementLink: s(60), line1: s(60), line2: s(60), lede: s(400), primary: s(40),
  secondary: s(40), note: s(200), reelId: z.string().uuid().nullable(), photos: homeBannerPhotosSchema,
  spaceTop: z.number().int().min(HERO_SPACE_MIN).max(HERO_SPACE_MAX),
  spaceBottom: z.number().int().min(HERO_SPACE_MIN).max(HERO_SPACE_MAX),
});
const exampleSchema = z.object({ reelId: z.string().uuid().nullable(), title: s(120).min(1), description: s(400), photos: z.array(photo).min(1).max(3) });
const quoteSchema = z.object({ quote: s(400).min(1), name: s(80), role: s(120), photo: photo.nullable() });
const carouselSchema = z.object({ visible: z.boolean(), eyebrow: s(60), heading: s(120).min(1), maxReels: z.number().int().min(0).max(48), loop: z.boolean(), speedSeconds: z.number().int().min(CAROUSEL_SPEED_MIN).max(CAROUSEL_SPEED_MAX) });
const exportedSchema = z.object({ visible: z.boolean(), label: s(40), chips: z.array(s(20)).max(8), note: s(120) });
const saveSchema = z.discriminatedUnion("key", [
  z.object({ key: z.literal("home_hero"), value: heroSchema.nullable() }),
  z.object({ key: z.literal("example_of_week"), value: exampleSchema.nullable() }),
  z.object({ key: z.literal("home_quote"), value: quoteSchema.nullable() }),
  z.object({ key: z.literal("home_carousel"), value: carouselSchema.nullable() }),
  z.object({ key: z.literal("home_exported"), value: exportedSchema.nullable() }),
]);

/** Admin: save a section (value null = reset to default). */
export const saveHomepageSection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => saveSchema.parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { error } = data.value
      ? await db.from("site_settings").upsert({ key: data.key, value: data.value, updated_at: new Date().toISOString(), updated_by: context.userId })
      : await db.from("site_settings").delete().eq("key", data.key);
    if (error) throw new Error(error.message);
    await db.from("admin_audit_log").insert({ admin_user_id: context.userId, action: data.value ? `homepage.${data.key}.update` : `homepage.${data.key}.reset`, workspace_id: null, target: data.key });
    return { ok: true };
  });
