import { createFileRoute } from "@tanstack/react-router";
import { setFrameText } from "@/lib/stillframe/frame-text";
import { z } from "zod";
import { handle, json, listTemplates, shopFromRequest } from "@/lib/shopify/session.server";
import { copyImage, fetchProducts, loadReel, replaceReel } from "@/lib/shopify/reel.server";
import { addSlides, appendReelSlides, applyReelStyle, buildReel, changeSize, formatPrice, itemsFromFrames, moveSlide, removeSlide, resetReelStyle, withLogoImage, SHOPIFY_SIZES, type ReelItem } from "@/lib/shopify/reel-build";
import { setKitLogo, storeLogo } from "@/lib/shopify/branding.server";
import { MAX_SLIDES } from "@/lib/stillframe/template-doc";
import type { Template } from "@/lib/stillframe/data";
import type { Format, Frame, ProjectWithFrames } from "@/lib/stillframe/types";
import { fetchGoogleFonts } from "@/lib/stillframe/font-list.server";
import { templateCards } from "@/lib/shopify/template-cards.server";

const id = z.string().uuid();
const textPatch = z.object({
  font_family: z.string().min(1).max(100).optional(), font_weight: z.number().int().min(100).max(900).optional(),
  size_px: z.number().min(11).max(240).optional(), color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
  position: z.enum(["top-left", "top-center", "top-right", "middle-left", "center", "middle-right", "bottom-left", "bottom-center", "bottom-right"]).optional(),
  animation: z.enum(["none", "rise", "fade", "pop", "typewriter"]).optional(), keep_under_headline: z.boolean().optional(),
}).strict();
const styleChange = z.union([
  z.object({ element: z.enum(["headline", "subline"]), scope: z.enum(["all", "slide"]), index: z.number().int().min(0).max(MAX_SLIDES - 1), patch: textPatch }),
  z.object({ element: z.literal("logo"), patch: z.object({
    positions: z.record(z.enum(["9:16", "4:5", "1:1", "16:9", "5:4"]), textPatch.shape.position.unwrap()).optional(),
    size_pct: z.number().min(5).max(100).optional(), show_on: z.enum(["all", "first_last", "selected"]).optional(),
    enabled: z.boolean().optional(), opacity: z.enum(["solid", "soft"]).optional(),
  }).strict() }),
]);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("get"), id }),
  z.object({ action: z.literal("fonts"), id }),
  z.object({
    action: z.literal("words"),
    id,
    frames: z.array(z.object({ headline: z.string().max(120), subline: z.string().max(120) })).max(MAX_SLIDES),
    signoff: z.string().max(60),
  }),
  z.object({ action: z.literal("signoff"), id, enabled: z.boolean() }),
  z.object({ action: z.literal("template"), id, templateId: z.string().uuid() }),
  z.object({ action: z.literal("size"), id, format: z.enum(SHOPIFY_SIZES as [Format, ...Format[]]) }),
  z.object({ action: z.literal("remove"), id, index: z.number().int().min(0) }),
  z.object({ action: z.literal("move"), id, from: z.number().int().min(0), to: z.number().int().min(0) }),
  z.object({ action: z.literal("photos"), id }),
  z.object({ action: z.literal("add"), id, productId: z.string().regex(/^gid:\/\/shopify\/Product\/\d+$/).optional(), url: z.string().url().max(1000).optional(), path: z.string().max(300).optional() }),
  z.object({ action: z.literal("upload-url"), id, kind: z.enum(["photo", "logo"]), type: z.enum(["image/jpeg", "image/png", "image/webp", "image/svg+xml"]) }),
  z.object({ action: z.literal("logo"), id, path: z.string().max(300) }),
  z.object({ action: z.literal("style"), id, change: styleChange }),
  z.object({ action: z.literal("logo-visible"), id, index: z.number().int().min(0).max(MAX_SLIDES - 1), visible: z.boolean() }),
  z.object({ action: z.literal("reset-style"), id }),
]);
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/svg+xml": "svg" };

// One endpoint for the reel screen. Always scoped to the token's shop workspace.
export const Route = createFileRoute("/api/public/shopify/reel")({
  server: {
    handlers: {
      POST: ({ request }) =>
        handle(async () => {
          const ctx = await shopFromRequest(request);
          const parsed = Body.safeParse(await request.json().catch(() => null));
          if (!parsed.success) return json({ error: "Invalid request." }, 400);
          const b = parsed.data;
          const current = await loadReel(ctx.admin, ctx.ws, b.id);
          if (!current) return json({ error: "Reel not found." }, 404);
          if (b.action === "fonts") return json(await fetchGoogleFonts());
          const p = current.project;
          const templates = await listTemplates(ctx.admin, ctx.shop);
          const uploads = `${ctx.ws}/shopify/uploads/`;

          /** Rebuilds slides with the reel's template, size, logo and sign-off, keeping words. */
          const rebuild = async (items: ReelItem[], templateId?: string) => {
            const t = (templates.find((x) => x.id === (templateId ?? p.template_id)) ?? templates.find((x) => x.is_reusable) ?? templates[0]) as unknown as Template | undefined;
            if (!t) throw new Error("No templates are available right now.");
            const next: ProjectWithFrames = buildReel(t, items, {
              shopName: p.end_card?.cta_text ?? "",
              workspaceId: ctx.ws,
              name: p.name,
              format: p.primary_format,
              logoPath: p.logo?.path ?? null,
              signoff: Boolean(p.end_card?.enabled),
            });
            await replaceReel(ctx.admin, ctx.ws, b.id, next);
          };
          const items = itemsFromFrames(p.frames, p.primary_format);
          let notice: string | null = null;

          if (b.action === "words") {
            for (const [i, f] of p.frames.entries()) {
              const w = b.frames[i];
              if (!w) continue;
              // Shared writer: base, main size and sizes sharing its words change together.
              const main = p.primary_format;
              let next: Frame = f;
              if (f.headline || w.headline.trim()) next = setFrameText({ ...next, headline: next.headline ?? {} }, main, main, "headline", w.headline, p.formats);
              if (f.subline || w.subline.trim()) next = setFrameText({ ...next, subline: next.subline ?? { ...(f.headline ?? {}), text: "", size_px: Math.round((f.headline?.size_px ?? 96) * 0.55), keep_under_headline: true, same_on_all: false } }, main, main, "subline", w.subline.trim(), p.formats);
              await ctx.admin.from("frames").update({ headline: next.headline, subline: next.subline, format_overrides: next.format_overrides ?? {} } as never).eq("id", f.id).eq("project_id", b.id);
            }
            const s = b.signoff.trim();
            await ctx.admin.from("projects").update({ end_card: { ...p.end_card, enabled: Boolean(p.end_card?.enabled) && Boolean(s), cta_text: s } } as never).eq("id", b.id).eq("workspace_id", ctx.ws);
          }
          if (b.action === "signoff") {
            await ctx.admin.from("projects").update({ end_card: { ...p.end_card, enabled: b.enabled, background: "last_photo" } } as never).eq("id", b.id).eq("workspace_id", ctx.ws);
          }
          if (b.action === "template") {
            if (!templates.some((x) => x.id === b.templateId)) return json({ error: "That template isn't available." }, 404);
            await rebuild(items, b.templateId);
          }
          if (b.action === "size") await replaceReel(ctx.admin, ctx.ws, b.id, changeSize(p, b.format));
          if (b.action === "style") await replaceReel(ctx.admin, ctx.ws, b.id, applyReelStyle(p, b.change));
          if (b.action === "logo-visible") {
            const frame = p.frames[b.index];
            if (!frame) return json({ error: "Slide not found." }, 404);
            await replaceReel(ctx.admin, ctx.ws, b.id, { ...p, frames: p.frames.map((f, i) => i === b.index ? { ...f, logo_visible: b.visible, format_overrides: { ...f.format_overrides, [p.primary_format]: { ...f.format_overrides?.[p.primary_format], logo_visible: b.visible } } } : f) });
          }
          if (b.action === "reset-style") {
            const t = templates.find((t) => t.id === p.template_id) as unknown as Template | undefined;
            if (!t) return json({ error: "That template isn't available." }, 404);
            await replaceReel(ctx.admin, ctx.ws, b.id, resetReelStyle(p, t));
          }
          if (b.action === "remove" || b.action === "move") {
            const r = b.action === "remove" ? removeSlide(p.frames, b.index) : moveSlide(p.frames, b.from, b.to);
            if (r.error) return json({ error: r.error }, 422);
            await replaceReel(ctx.admin, ctx.ws, b.id, { ...p, frames: r.items });
          }
          if (b.action === "photos") {
            const ids = [...new Set(items.map((i) => i.productId).filter((x): x is string => !!x))];
            const products = ids.length ? await fetchProducts(ctx.shop, await ctx.accessToken(), ids) : [];
            return json({ products: products.map((x) => ({ id: x.id, title: x.title, images: x.images.map((i) => i.url) })) });
          }
          if (b.action === "add") {
            if (items.length >= MAX_SLIDES) return json({ error: addSlides(items, [{ path: "", headline: "", subline: null }]).error }, 422);
            let item: ReelItem | null = null;
            if (b.path) {
              if (!b.path.startsWith(uploads) || b.path.includes("..") || !/\.(jpg|png|webp)$/.test(b.path)) return json({ error: "Not found." }, 404);
              item = { path: b.path, headline: "", subline: null };
            } else if (b.productId && b.url && items.some((i) => i.productId === b.productId)) {
              const [prod] = await fetchProducts(ctx.shop, await ctx.accessToken(), [b.productId]);
              if (!prod || !prod.images.some((i) => i.url === b.url)) return json({ error: "That photo isn't on this product." }, 404);
              const path = await copyImage(ctx.admin, ctx.ws, `add-${Date.now()}`, items.length, b.url);
              if (!path) return json({ error: "We couldn't copy that photo. Please try another." }, 502);
              item = { path, headline: prod.title, subline: formatPrice(prod.price), productId: prod.id };
            }
            if (!item) return json({ error: "Choose a photo." }, 400);
            const r = appendReelSlides(p, [item]);
            if (r.error) return json({ error: r.error }, 422);
            await replaceReel(ctx.admin, ctx.ws, b.id, r.reel);
          }
          if (b.action === "upload-url") {
            if (b.kind === "photo" && b.type === "image/svg+xml") return json({ error: "Use a JPG, PNG or WebP photo." }, 400);
            const path = `${uploads}${b.kind}-${crypto.randomUUID()}.${EXT[b.type]}`;
            const { data, error } = await ctx.admin.storage.from("media").createSignedUploadUrl(path);
            if (error || !data) return json({ error: "Could not prepare the upload." }, 500);
            return json({ path, uploadUrl: data.signedUrl });
          }
          if (b.action === "logo") {
            if (!b.path.startsWith(`${uploads}logo-`) || b.path.includes("..")) return json({ error: "Not found." }, 404);
            const { data: file } = await ctx.admin.storage.from("media").download(b.path);
            if (!file) return json({ error: "Upload not found." }, 404);
            let key: string;
            try {
              key = await storeLogo(ctx.admin, ctx.ws, await file.arrayBuffer(), file.type || (b.path.endsWith(".svg") ? "image/svg+xml" : "image/png"));
            } catch (e) {
              return json({ error: (e as Error).message }, 422);
            } finally {
              await ctx.admin.storage.from("media").remove([b.path]);
            }
            await setKitLogo(ctx.admin, ctx.ws, key);
            await ctx.admin.from("projects").update({ logo: withLogoImage(p, key).logo } as never).eq("id", b.id).eq("workspace_id", ctx.ws);
            notice = "Logo saved. Your next reels will use it too.";
          }

          const reel = b.action === "get" ? current : await loadReel(ctx.admin, ctx.ws, b.id);
          return json({ ...reel, notice, maxSlides: MAX_SLIDES, templates: await templateCards(ctx.admin, templates) });
        }),
    },
  },
});
