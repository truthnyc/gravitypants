import { aimanteTitle } from "@/lib/site/reels";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { brandPublicationFields, createBrandInput } from "./admin-fields";
import { reelMoodsInput } from "./mood-admin";
import { sanitizeSvg } from "@/lib/stillframe/svg-safety";
import { normalizeWebsite } from "./application-security";
import { validSubcategory } from "./subcategories";
import {
  BRAND_DESCRIPTION_MAX, BRAND_NAME_MAX, CATEGORIES, categorySlug, DEFAULT_BRAND_CATEGORY, GRACE_DAYS, BRAND_MOODS_MAX, isPublicCategory, REEL_DESCRIPTION_MAX, SLUG_MAX,
  WORDING_VERSION, permissionWording, toSlug, validFullName,
  type DirStatus, type DirectoryCard, type PlanTag, type ShareBrand,
} from "./directory";

/* eslint-disable @typescript-eslint/no-explicit-any */
const POSTER_PREFIX = "media:";
// Public media links last an hour, so a reel that is hidden or unpublished stops being viewable soon after.
const PUBLIC_LINK_SECONDS = 60 * 60;

/** Keep only moods that exist in the master moods table (deduped, in order). */
async function cleanMoods(sb: any, moods: string[]): Promise<string[]> {
  const uniq = [...new Set(moods)];
  if (!uniq.length) return [];
  const { data } = await sb.from("moods").select("name").in("name", uniq);
  const ok = new Set(((data ?? []) as any[]).map((r) => r.name as string));
  return uniq.filter((m) => ok.has(m));
}

async function signPosters<T extends { poster_url: string | null }>(rows: T[]): Promise<(T & { poster: string | null })[]> {
  const paths = rows.map((r) => r.poster_url).filter((p): p is string => !!p && p.startsWith(POSTER_PREFIX)).map((p) => p.slice(POSTER_PREFIX.length));
  const m = new Map<string, string>();
  if (paths.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.storage.from("media").createSignedUrls(paths, PUBLIC_LINK_SECONDS);
    for (const x of data ?? []) if (x.path && x.signedUrl) m.set(x.path, x.signedUrl);
  }
  return rows.map((r) => ({ ...r, poster: r.poster_url?.startsWith(POSTER_PREFIX) ? m.get(r.poster_url.slice(POSTER_PREFIX.length)) ?? null : r.poster_url }));
}

const LOGO_PREFIX = "brand-assets:";
async function signLogo(url: string | null): Promise<string | null> {
  if (!url) return null;
  if (!url.startsWith(LOGO_PREFIX)) return url.startsWith("https://") ? url : null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.storage.from("brand-assets").createSignedUrl(url.slice(LOGO_PREFIX.length), 60 * 60 * 24);
  return data?.signedUrl ?? null;
}

/** Brand members upload (or remove) the logo shown on their Directory brand page. */
export const setBrandLogo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    brandId: z.string().uuid(),
    file: z.object({ base64: z.string().max(3_000_000), type: z.enum(["image/png", "image/jpeg", "image/webp", "image/svg+xml"]) }).nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: b } = await sb.from("directory_brands").select("id, workspace_id").eq("id", data.brandId).maybeSingle();
    if (!b) throw new Error("This brand page isn't available");
    const [{ data: canEdit }, { data: isStaff }] = await Promise.all([
      sb.rpc("is_workspace_admin", { _ws: b.workspace_id }),
      sb.rpc("is_platform_admin"),
    ]);
    if (canEdit !== true && isStaff !== true) throw new Error("Only this brand's owner or admins can change its logo");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let logo: string | null = null;
    if (data.file) {
      const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" }[data.file.type];
      const path = `${b.workspace_id}/directory-logo-${Date.now()}.${ext}`;
      const raw = Uint8Array.from(atob(data.file.base64), (c) => c.charCodeAt(0));
      const bytes = data.file.type === "image/svg+xml" ? new TextEncoder().encode(sanitizeSvg(new TextDecoder().decode(raw))) : raw;
      const { error } = await supabaseAdmin.storage.from("brand-assets").upload(path, bytes, { contentType: data.file.type });
      if (error) throw new Error("Couldn't upload the logo");
      logo = LOGO_PREFIX + path;
    }
    const db = (canEdit === true ? sb : supabaseAdmin) as any;
    const { error } = await db.from("directory_brands").update({ logo_url: logo }).eq("id", b.id);
    if (error) throw new Error("Couldn't save the logo");
    if (canEdit !== true) {
      await (supabaseAdmin as any).from("admin_audit_log").insert({ admin_user_id: context.userId, action: logo ? "brand.logo.set" : "brand.logo.remove", workspace_id: b.workspace_id, target: b.id });
    }
    return { ok: true };
  });

async function planState(sb: any, ws: string, brandEnded: string | null): Promise<{ tag: PlanTag; endedAt: string | null }> {
  const { data: plan } = await sb.rpc("directory_effective_plan", { _ws: ws });
  if (plan) return { tag: String(plan).startsWith("business") ? "business" : "simple", endedAt: null };
  const { data: bill } = await sb.rpc("effective_billing", { _ws: ws });
  const end = brandEnded ?? (bill && bill.plan !== "trial" && bill.plan !== "none" ? (bill.current_period_end ?? bill.comp_until ?? null) : null);
  if (end && Date.now() - new Date(end).getTime() < GRACE_DAYS * 86_400_000) return { tag: "ended", endedAt: end };
  return { tag: "trial", endedAt: null };
}

/** Everything the Share step needs for one ad. */
export const getShareContext = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ adId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: ad } = await sb.from("projects").select("id, workspace_id, name, template_id, formats").eq("id", data.adId).maybeSingle();
    if (!ad) throw new Error("This ad isn't available");
    const { data: b } = await sb.from("directory_brands").select("*").eq("workspace_id", ad.workspace_id).maybeSingle();
    const { data: isStaff } = await sb.rpc("is_platform_admin");
    // Staff may file a reel under any existing brand page; read the reel by ad so a reel already filed elsewhere is found.
    const { data: reel } = b || isStaff === true ? await sb.from("directory_reels").select("id, status, tags, moods, title, display_title, description, brand_id").eq("ad_id", ad.id).maybeSingle() : { data: null };
    const { data: last } = b && !reel ? await sb.from("directory_reels").select("tags, moods").eq("brand_id", b.id).order("updated_at", { ascending: false }).limit(1).maybeSingle() : { data: null };
    // Brand kits belong to paid plans; without one the workspace name is the starting brand name.
    const { data: kitsOn } = await sb.rpc("brand_kits_enabled", { _ws: ad.workspace_id });
    const { data: kit } = kitsOn === true ? await sb.from("brand_kits").select("name").eq("workspace_id", ad.workspace_id).order("is_default", { ascending: false }).limit(1).maybeSingle() : { data: null };
    const { data: ws } = await sb.from("workspaces").select("name").eq("id", ad.workspace_id).maybeSingle();
    const { data: member } = await sb.from("workspace_members").select("role").eq("workspace_id", ad.workspace_id).eq("user_id", context.userId).maybeSingle();
    const { data: profile } = await sb.from("profiles").select("display_name").eq("user_id", context.userId).maybeSingle();
    const plan = await planState(sb, ad.workspace_id, b?.plan_ended_at ?? null);
    const fallbackName = kit?.name ?? String(ws?.name ?? "").replace(/'s ads$/, "");
    const brand: ShareBrand = b
      ? { id: b.id, name: b.name, website_url: b.website_url ?? "", category: b.category, description: b.description ?? "", slug: b.slug, first_approved_at: b.first_approved_at }
      : { id: null, name: fallbackName, website_url: "", category: DEFAULT_BRAND_CATEGORY, description: "", slug: toSlug(fallbackName || "brand"), first_approved_at: null };
    let brandChoices: { id: string; name: string; slug: string; category: string; approved: boolean }[] = [];
    if (isStaff === true) {
      const { data: all } = await sb.from("directory_brands").select("id, name, slug, category, first_approved_at").order("name").limit(1000);
      brandChoices = ((all ?? []) as any[]).filter((x) => x.id !== b?.id).map((x) => ({ id: x.id, name: x.name, slug: x.slug, category: x.category, approved: !!x.first_approved_at }));
    }
    return {
      brand,
      brandChoices,
      currentBrandId: ((reel as any)?.brand_id as string | undefined) ?? null,
      reel: reel ? { id: reel.id as string, status: reel.status as DirStatus, tags: reel.tags as string[], moods: reel.moods as string[], title: (reel.title as string | null) ?? null, displayTitle: (reel.display_title as string | null) ?? "", description: (reel.description as string | null) ?? "" } : null,
      prefill: { tags: (reel?.tags ?? (last?.tags?.length ? last.tags : null) ?? b?.default_tags ?? []) as string[], moods: (reel?.moods ?? last?.moods ?? []) as string[] },
      plan,
      email: (context.claims as any)?.email ?? "",
      role: (member?.role as string | undefined) ?? "member",
      displayName: (profile?.display_name as string | null) ?? "",
    };
  });

async function uniqueSlug(sb: any, base: string) {
  for (let i = 0; i < 20; i++) {
    const suffix = `-${i + 1}`;
    const s = i ? `${base.slice(0, SLUG_MAX - suffix.length)}${suffix}` : base.slice(0, SLUG_MAX);
    const { data } = await sb.rpc("slug_status", { _slug: s, _brand: null });
    if (data === "available") return s;
  }
  return `${base.slice(0, 23)}-${crypto.randomUUID().slice(0, 6)}`;
}

export const shareSchema = z.object({
  adId: z.string().uuid(),
  brand: z.object({
    name: z.string().trim().min(1).max(BRAND_NAME_MAX),
    website_url: z.string().trim().max(300),
    category: z.enum(CATEGORIES),
  }),
  description: z.string().trim().max(REEL_DESCRIPTION_MAX),
  tags: z.array(z.string().trim().min(1).max(40)).max(20),
  moods: z.array(z.string().trim().toLowerCase().max(30)).max(60),
  show: z.boolean(),
  fullName: z.string().trim().max(120),
  jobTitle: z.string().trim().max(120),
  agreed: z.boolean(),
  posterPath: z.string().max(400).nullable(),
  displayTitle: z.string().trim().max(60).optional(),
  /** Staff only: file the reel under this existing brand page without changing its details. */
  targetBrandId: z.string().uuid().nullable().optional(),
});

/** Saves the brand and the reel's listing; when shown, records the permission in the same request. */
/** Plain wording for the database's listing rules (see reel_listing_guard). */
export function listingError(message: string): string {
  if (message.includes("LISTING_LIMIT")) return "Your Free plan brand page shows up to 3 reels. Upgrade to show unlimited reels.";
  if (message.includes("LISTING_WATERMARK")) return "Only watermark-free reels can be added to your brand page. Upgrade to export without a watermark.";
  return message;
}

export const shareReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => shareSchema.parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: ad } = await sb.from("projects").select("id, workspace_id, name, template_id, formats").eq("id", data.adId).maybeSingle();
    if (!ad) throw new Error("This ad isn't available");
    const plan = await planState(sb, ad.workspace_id, null);
    if (plan.tag === "ended") throw new Error("Sharing to the Directory is part of paid plans.");
    const { data: before } = await sb.from("directory_reels").select("status").eq("ad_id", data.adId).maybeSingle();
    // Already-shared reels can update their listing without re-recording permission.
    const keepShared = data.show && !data.agreed && (before?.status === "live" || before?.status === "in_review");
    if (data.show && !keepShared && (!data.agreed || !validFullName(data.fullName))) throw new Error("Type your first and last name to give permission.");
    let website = data.brand.website_url;
    if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
    if (website) { try { new URL(website); } catch { throw new Error("That website link doesn't look right."); } }

    let { data: brand } = await sb.from("directory_brands").select("id, name, first_approved_at").eq("workspace_id", ad.workspace_id).maybeSingle();
    // Staff can file the reel under another existing brand page; that page's details are never overwritten.
    let db = sb;
    if (data.targetBrandId && data.targetBrandId !== brand?.id) {
      const { data: isStaff } = await sb.rpc("is_platform_admin");
      if (isStaff !== true) throw new Error("You can only share to your own brand page.");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      db = supabaseAdmin as any;
      const { data: target } = await db.from("directory_brands").select("id, name, first_approved_at").eq("id", data.targetBrandId).maybeSingle();
      if (!target) throw new Error("That brand page isn't available.");
      brand = target;
      await db.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "reel.share.to_brand", workspace_id: ad.workspace_id, target: target.id });
    } else {
      const fields = { name: data.brand.name, website_url: website || null, category: data.brand.category };
      if (brand) {
        const { error } = await sb.from("directory_brands").update(fields).eq("id", brand.id);
        if (error) throw new Error(error.message);
      } else {
        // A brand's first listing must land in a visitor-visible category; staff-only ones are set later from the admin screens.
        if (!isPublicCategory(data.brand.category)) throw new Error("Pick a category for your brand.");
        const slug = await uniqueSlug(sb, toSlug(data.brand.name));
        const { data: created, error } = await sb.from("directory_brands").insert({ ...fields, workspace_id: ad.workspace_id, slug }).select("id, name, first_approved_at").single();
        if (error) throw new Error(error.message);
        brand = created;
      }
    }
    const { data: prev } = await db.from("directory_reels").select("id, status, title").eq("ad_id", ad.id).maybeSingle();
    const status: DirStatus = data.show ? (brand.first_approved_at ? "live" : "in_review") : prev?.status === "hidden" ? "hidden" : "private";
    const tags = [...new Set(data.tags.map((t) => t.toLowerCase()))];
    const { pinReelVideo } = await import("./directory.server");
    // A live reel's video only changes through a staff-reviewed update (submitReelUpdate).
    const videoUrl = data.show && prev?.status !== "live" ? await pinReelVideo(sb, ad.workspace_id, ad.id).catch(() => null) : null;
    const row = {
      ad_id: ad.id, brand_id: brand.id, status, tags, moods: await cleanMoods(sb, data.moods), template_id: ad.template_id, formats: (ad.formats as string[]).map((f) => f.replace(":", "x")),
      description: data.description || null,
      ...(data.displayTitle !== undefined ? { display_title: data.displayTitle || null } : {}),
      ...(prev?.title ? {} : { title: ad.name as string }),
      ...(data.posterPath ? { poster_url: `${POSTER_PREFIX}${data.posterPath}` } : {}),
      ...(videoUrl ? { video_url: videoUrl } : {}),
    };
    const { data: reel, error } = prev
      ? await db.from("directory_reels").update(row).eq("id", prev.id).select("id, status").single()
      : await db.from("directory_reels").insert(row).select("id, status").single();
    if (error) throw new Error(listingError(error.message));

    if (data.show && !keepShared) {
      const req = getRequest();
      const ip = req?.headers.get("cf-connecting-ip") ?? req?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
      const { error: logErr } = await db.from("permission_log").insert({
        directory_reel_id: reel.id, ad_id: ad.id, brand_id: brand.id, user_id: context.userId, action: "granted",
        full_name: data.fullName.trim(), job_title: data.jobTitle || null, wording_version: WORDING_VERSION,
        wording_text: permissionWording(brand.name ?? data.brand.name), ip_address: ip, user_agent: req?.headers.get("user-agent")?.slice(0, 400) ?? null,
      });
      if (logErr) {
        // Never leave a reel public without a recorded permission.
        await db.from("directory_reels").update({ status: prev?.status === "live" ? "live" : "private" }).eq("id", reel.id);
        throw new Error("Your permission couldn't be saved, so the reel wasn't shared. Try again.");
      }
    }
    return { status: reel.status as DirStatus };
  });

/** Hides a reel and records the withdrawal. */
export const hideReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ adId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: reel } = await sb.from("directory_reels").select("id, brand_id, ad_id").eq("ad_id", data.adId).maybeSingle();
    if (!reel) throw new Error("This reel isn't in the Directory.");
    const { data: lastGrant } = await sb.from("permission_log").select("full_name, job_title").eq("brand_id", reel.brand_id).eq("user_id", context.userId).eq("action", "granted").order("created_at", { ascending: false }).limit(1).maybeSingle();
    const { data: profile } = await sb.from("profiles").select("display_name").eq("user_id", context.userId).maybeSingle();
    const { data: b } = await sb.from("directory_brands").select("name").eq("id", reel.brand_id).single();
    const email = (context.claims as any)?.email ?? "";
    const req = getRequest();
    const { error: logErr } = await sb.from("permission_log").insert({
      directory_reel_id: reel.id, ad_id: reel.ad_id, brand_id: reel.brand_id, user_id: context.userId, action: "withdrawn",
      full_name: lastGrant?.full_name ?? profile?.display_name ?? email, job_title: lastGrant?.job_title ?? null,
      wording_version: WORDING_VERSION, wording_text: `Withdrawn: ${permissionWording(b?.name ?? "")}`,
      ip_address: req?.headers.get("cf-connecting-ip") ?? null, user_agent: req?.headers.get("user-agent")?.slice(0, 400) ?? null,
    });
    if (logErr) throw new Error(logErr.message);
    const { error } = await sb.from("directory_reels").update({ status: "hidden", hidden_reason: "brand", in_showcase: false, showcase_order: null, showcase_at: null, showcase_by: null, pending_status: "none", pending_video_url: null, pending_submitted_at: null }).eq("id", reel.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Brands can change a reel's moods at any time; only names from the master list are kept. */
export const saveReelMoods = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => reelMoodsInput.parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: reel } = await sb.from("directory_reels").select("id, ad_id").eq("ad_id", data.adId).maybeSingle();
    if (!reel) throw new Error("This reel isn't in the Directory.");
    const moods = await cleanMoods(sb, data.moods);
    const { error } = await sb.from("directory_reels").update({ moods }).eq("id", reel.id);
    if (error) throw new Error(error.message);
    return { ok: true, moods };
  });

/** Directory status per ad for Reels. */
export const getAdStatuses = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: b } = await sb.from("directory_brands").select("id, plan_ended_at").eq("workspace_id", data.workspaceId).maybeSingle();
    if (!b) return { statuses: {} as Record<string, DirStatus>, liveUntil: null as string | null, hasBrand: false };
    const { data: reels } = await sb.from("directory_reels").select("ad_id, status").eq("brand_id", b.id);
    const plan = await planState(sb, data.workspaceId, b.plan_ended_at);
    const liveUntil = plan.tag === "ended" && plan.endedAt ? new Date(new Date(plan.endedAt).getTime() + GRACE_DAYS * 86_400_000).toISOString() : null;
    return { statuses: Object.fromEntries((reels ?? []).map((r: any) => [r.ad_id, r.status])) as Record<string, DirStatus>, liveUntil, hasBrand: true };
  });

/** Account → Directory: brand, its reels and the permission log. */
export const getDirectoryAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: b } = await sb.from("directory_brands").select("*").eq("workspace_id", data.workspaceId).maybeSingle();
    if (!b) return null;
    const { data: reels } = await sb.from("directory_reels").select("id, ad_id, status, updated_at, title, formats, poster_url, in_showcase, pending_status, pending_submitted_at, pending_note, moods, projects(name)").eq("brand_id", b.id).order("updated_at", { ascending: false });
    const { data: log } = await sb.from("permission_log").select("id, created_at, ad_id, action, full_name, job_title, email, wording_version, wording_text").eq("brand_id", b.id).order("created_at", { ascending: false }).limit(500);
    const names = new Map<string, string>((reels ?? []).map((r: any) => [r.ad_id, r.title ?? r.projects?.name ?? "Untitled"]));
    const { data: featured } = await sb.rpc("is_featured_brand", { _brand: b.id });
    // Website reels staff attached to this brand (e.g. during client onboarding); published only, per RLS.
    const { data: siteReels } = await sb.from("site_reels").select("id, title, display_title, format").eq("brand_id", b.id).eq("published", true).order("sort_order");
    const posterPaths = ((reels ?? []) as any[]).map((r) => r.poster_url as string | null).filter((p): p is string => !!p?.startsWith("media:")).map((p) => p.slice(6));
    const signedPosters = new Map<string, string>();
    if (posterPaths.length) {
      const bucket = sb.storage.from("media");
      const { data: sp } = await bucket.createSignedUrls(posterPaths, 300);
      for (const x of sp ?? []) if (x.signedUrl && x.path) signedPosters.set(x.path, x.signedUrl);
    }
    // Shopper visits to the brand's website from Aimanté (brand page, popups, Stage view). Brand row above came through RLS, so the caller is a member.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const visitsByReel = new Map<string, number>();
    let visits = 0;
    for (let f = 0; f < 200000; f += 1000) {
      const { data: rows } = await (supabaseAdmin as any).from("directory_click_events").select("reel_id").eq("brand_id", b.id).range(f, f + 999);
      for (const r of rows ?? []) { visits++; if (r.reel_id) visitsByReel.set(r.reel_id, (visitsByReel.get(r.reel_id) ?? 0) + 1); }
      if (!rows || rows.length < 1000) break;
    }
    return {
      visits,
      brand: { id: b.id as string, name: b.name as string, slug: b.slug as string, description: (b.description ?? "") as string, logo: await signLogo(b.logo_url), website: (b.website_url ?? "") as string, category: (b.category ?? "Other") as string, moods: (b.moods ?? []) as string[], featured: !!featured, planEndedAt: (b.plan_ended_at ?? null) as string | null, live: b.status === "live" },
      reels: ((reels ?? []) as any[]).map((r: any) => ({ adId: r.ad_id as string, name: (r.title as string | null) ?? r.projects?.name ?? "Untitled", status: r.status as DirStatus, updated: r.updated_at as string, size: ((r.formats ?? [])[0] ?? "").replace("x", ":") as string, thumb: r.poster_url?.startsWith("media:") ? signedPosters.get(r.poster_url.slice(6)) ?? null : null, inShowcase: !!r.in_showcase, moods: (r.moods ?? []) as string[], pending: (r.pending_status ?? "none") as PendingStatus, pendingAt: (r.pending_submitted_at ?? null) as string | null, pendingNote: (r.pending_note ?? null) as string | null, visits: visitsByReel.get(r.id) ?? 0 })),
      siteReels: ((siteReels ?? []) as any[]).map((r) => ({ id: r.id as string, name: ((r.display_title as string | null) || (r.title as string)) as string, size: (r.format ?? "") as string, visits: visitsByReel.get(r.id) ?? 0 })),
      log: (log ?? []).map((l: any) => ({ ...l, reel: names.get(l.ad_id) ?? "Removed ad" })) as {
        id: string; created_at: string; reel: string; action: "granted" | "withdrawn"; full_name: string; job_title: string | null; email: string; wording_version: string; wording_text: string;
      }[],
    };
  });

/** Brands can edit the short description shown in their public page header. */
export const saveBrandDescription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    brandId: z.string().uuid(),
    description: z.string().trim().max(BRAND_DESCRIPTION_MAX),
    name: z.string().trim().min(1).max(50).optional(),
    website: z.string().trim().max(300).optional(),
    category: z.enum(CATEGORIES).optional(),
    moods: z.array(z.string().trim().toLowerCase().max(30)).max(BRAND_MOODS_MAX).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const patch: Record<string, unknown> = { description: data.description || null };
    if (data.moods) patch["moods"] = await cleanMoods(context.supabase, data.moods);
    if (data.name) patch["name"] = data.name;
    if (data.category) patch["category"] = data.category;
    if (data.website !== undefined) {
      let w = data.website;
      if (w && !/^https?:\/\//i.test(w)) w = `https://${w}`;
      if (w) { try { new URL(w); } catch { throw new Error("That website link doesn't look right."); } }
      patch["website_url"] = w || null;
    }
    const { error } = await (context.supabase as any).from("directory_brands")
      .update(patch)
      .eq("id", data.brandId);
    if (error) throw new Error("Couldn't save the brand description");
    return { ok: true };
  });

/** Brands can rename their own Directory reel (the title shown publicly). */
export const renameDirectoryReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ adId: z.string().uuid(), title: z.string().trim().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: reel } = await sb.from("directory_reels").select("id").eq("ad_id", data.adId).maybeSingle();
    if (!reel) throw new Error("This reel isn't in the Directory yet.");
    const { error } = await sb.from("directory_reels").update({ title: data.title }).eq("id", reel.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const checkSlug = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().max(SLUG_MAX), brandId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: st } = await (context.supabase as any).rpc("slug_status", { _slug: data.slug, _brand: data.brandId });
    return st as "invalid" | "reserved" | "yours" | "taken" | "available";
  });

export const saveSlug = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().regex(/^[a-z0-9-]{3,30}$/), brandId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: st } = await sb.rpc("slug_status", { _slug: data.slug, _brand: data.brandId });
    if (st !== "available") throw new Error(st === "yours" ? "That's already your address." : "That address is taken. Try another.");
    const { data: isMember } = await sb.rpc("is_brand_member", { _brand: data.brandId });
    if (!isMember) throw new Error("You can't change this brand's address.");
    const { data: b } = await sb.from("directory_brands").select("slug").eq("id", data.brandId).single();
    // History rows are written server-side with the brand's real previous slug, never a caller-chosen one.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: hErr } = await supabaseAdmin.from("directory_slug_history").insert({ brand_id: data.brandId, old_slug: b.slug });
    if (hErr) throw new Error(hErr.message);
    const { error } = await sb.from("directory_brands").update({ slug: data.slug }).eq("id", data.brandId);
    if (error) throw new Error(error.message);
    return { slug: data.slug };
  });


/* ---------------- public */

export const searchDirectoryLegacy = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ q: z.string().max(200).default(""), size: z.enum(["9x16", "1x1", "16x9"]).nullable().default(null) }).parse(d))
  .handler(async ({ data }): Promise<DirectoryCard[]> => {
    const { publicClient } = await import("@/lib/site/reels.server");
    const { toCards } = await import("./directory.server");
    const { data: rows, error } = await (publicClient() as any).rpc("search_directory", { q: data.q, size: data.size });
    if (error) { console.error(error); return []; }
    return toCards(rows ?? []);
  });

/** Public: every brand page visitors can see (RLS hides brands whose plan ended). */
export const listPublicBrands = createServerFn({ method: "GET" }).handler(async () => {
  const { publicClient } = await import("@/lib/site/reels.server");
  const { data, error } = await (publicClient() as any).from("directory_brands").select("id, name, slug, category, logo_url, updated_at").eq("status", "live").order("name");
  if (error) { console.error(error); return [] as { id: string; name: string; slug: string; category: string; logo_url: string | null; updated_at: string }[]; }
  return Promise.all(((data ?? []) as any[]).map(async (b) => ({ id: b.id as string, name: b.name as string, slug: b.slug as string, category: b.category as string, logo_url: (await signLogo(b.logo_url)) as string | null, updated_at: b.updated_at as string })));
});

export const getBrandPage = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().max(60) }).parse(d))
  .handler(async ({ data }) => {
    const { publicClient } = await import("@/lib/site/reels.server");
    const { toCards } = await import("./directory.server");
    const pc = publicClient() as any;
    const empty = { redirect: null as string | null, linkedMoods: [] as string[], brand: null, reels: [] as DirectoryCard[], siteReels: [] as import("@/lib/site/reels").SiteReel[], more: [] as { name: string; slug: string; poster: string | null; category: string }[] };
    const { data: b } = await pc.from("directory_brands").select("id, name, website_url, category, description, slug, logo_url, moods, affiliated, status, updated_at").eq("slug", data.slug).eq("status", "live").maybeSingle();
    if (!b) {
      const { data: h } = await pc.from("directory_slug_history").select("brand_id").eq("old_slug", data.slug).order("changed_at", { ascending: false }).limit(1).maybeSingle();
      if (h) {
        const { data: nb } = await pc.from("directory_brands").select("slug").eq("id", h.brand_id).maybeSingle();
        if (nb) return { ...empty, redirect: nb.slug as string };
      }
      return empty;
    }
    const { data: reels } = await pc.from("directory_reels").select("id, tags, moods, formats, published_at, templates(name)").eq("brand_id", b.id).eq("status", "live").order("published_at", { ascending: false });
    const { listSiteReels } = await import("@/lib/site/reels.functions");
    const allSiteReels = (await listSiteReels()).filter((r) => r.source !== "client");
    const siteReels = allSiteReels.filter((r) => r.brandSlug === b.slug).map((r) => ({ ...r, title: aimanteTitle(r) }));
    const { data: featured } = await pc.rpc("is_featured_brand", { _brand: b.id });
    const cards = await toCards((reels ?? []).map((r: any) => ({ id: r.id, brand_name: b.name, brand_slug: b.slug, category: b.category, tags: r.tags, moods: r.moods, formats: r.formats, template_name: r.templates?.name ?? null, featured })));
    const { pickDiscoverBrands, pickPrimaryReel } = await import("./brand-page");
    const { data: relatedBrands } = await pc.from("directory_brands").select("id, name, slug, category, moods, logo_url").eq("status", "live").neq("id", b.id).order("name");
    const related = pickDiscoverBrands({ slug: b.slug, category: b.category, moods: b.moods ?? [] }, ((relatedBrands ?? []) as any[]).map((o) => ({ ...o, moods: o.moods ?? [] })), 6);
    // Fetch one primary live Directory reel per selected brand, not a same-category search slice.
    // Embedded limits apply per brand and keep this a single caller-scoped public read.
    const { data: primaryBrands, error: primaryError } = related.length ? await pc.from("directory_brands")
      .select("id, directory_reels(id, poster_url, in_showcase, published_at)")
      .in("id", related.map((other) => other.id))
      .eq("directory_reels.status", "live")
      .order("in_showcase", { referencedTable: "directory_reels", ascending: false })
      .order("published_at", { referencedTable: "directory_reels", ascending: false, nullsFirst: false })
      .order("id", { referencedTable: "directory_reels", ascending: true })
      .limit(1, { referencedTable: "directory_reels" }) : { data: [], error: null };
    if (primaryError) throw new Error("Couldn't load related brand reels");
    const primaryRows = await signPosters(((primaryBrands ?? []) as any[]).flatMap((other) =>
      (other.directory_reels ?? []).map((r: any) => ({ ...r, brandId: other.id }))));
    const relatedPosters = new Map(related.map((other) => {
      const candidates = [
        ...primaryRows.filter((r) => r.brandId === other.id).map((r) => ({ id: r.id as string, featured: !!r.in_showcase, publishedAt: r.published_at as string | null, poster: r.poster })),
        // Published editorial website reels are featured in the Directory and stage.
        ...allSiteReels.filter((r) => r.brandSlug === other.slug).map((r) => ({ id: r.id, featured: true, publishedAt: r.uploadDate ?? null, poster: r.poster })),
      ];
      return [other.slug, pickPrimaryReel(candidates)?.poster ?? null] as const;
    }));
    // Same server search the /mood/ pages use, so a mood links only when its page has brands.
    const { data: facets } = await pc.rpc("directory_faceted_search", { q: "", f_moods: [], f_categories: [], f_brands: [], page: 1, page_size: 1 });
    const moodCounts = ((facets as any)?.moods ?? {}) as Record<string, number>;
    const linkedMoods = ((b.moods ?? []) as string[]).filter((m) => (moodCounts[m.toLowerCase()] ?? 0) > 0);
    return {
      redirect: null,
      linkedMoods,
       brand: { id: b.id as string, name: b.name as string, website_url: b.website_url as string | null, category: b.category as string, description: b.description as string | null, slug: b.slug as string, logo_url: await signLogo(b.logo_url), moods: (b.moods ?? []) as string[], affiliated: b.affiliated as boolean, featured: !!featured, updated_at: b.updated_at as string },
      // Stored publish date per reel, for VideoObject uploadDate.
      reels: cards.map((c) => ({ ...c, uploadDate: ((reels ?? []) as any[]).find((r) => r.id === c.reel_id)?.published_at as string | null ?? null })),
      siteReels,
      more: await Promise.all(related.map(async (other: any) => ({ name: other.name as string, slug: other.slug as string, category: other.category as string, poster: relatedPosters.get(other.slug) ?? await signLogo(other.logo_url) }))),
    };
  });

/** Public: report a live reel. */
export const reportReel = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ reelId: z.string().uuid(), reason: z.string().trim().min(1).max(500), email: z.string().trim().email().max(200).optional().or(z.literal("")) }).parse(d))
  .handler(async ({ data }) => {
    const { publicClient } = await import("@/lib/site/reels.server");
    const { error } = await (publicClient() as any).from("directory_reports").insert({ directory_reel_id: data.reelId, reason: data.reason, reporter_email: data.email || null });
    if (error) throw new Error("That report couldn't be sent. Try again.");
    return { ok: true };
  });

/** "Make one like this": a new ad from the reel's template only, logged for analytics. */
export const makeOneLikeThis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reelId: z.string().uuid().nullable(), templateId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: t } = await sb.from("templates").select("id, name, slug").eq("id", data.templateId).maybeSingle();
    if (!t) throw new Error("This template isn't available anymore.");
    await sb.from("directory_make_events").insert({ directory_reel_id: data.reelId, template_id: t.id, user_id: context.userId });
    return { slug: t.slug as string | null, name: t.name as string, id: t.id as string };
  });

/* ---------------- admin review */

async function assertAdmin(sb: any) {
  const { data } = await sb.rpc("is_platform_admin");
  if (!data) throw new Error("Forbidden");
}

export const listDirectoryReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { data } = await sb.from("directory_reels").select("id, ad_id, brand_id, status, tags, moods, poster_url, updated_at, in_showcase, showcase_order, review_note, hidden_reason, title, description, directory_brands(name, slug, website_url, category, description, first_approved_at), projects(name)").order("updated_at", { ascending: false }).limit(300);
    const rows = await signPosters(data ?? []);
    const ids = rows.map((r: any) => r.id);
    const { data: logs } = ids.length ? await sb.from("permission_log").select("directory_reel_id, full_name, job_title, email, created_at, wording_version, action").in("directory_reel_id", ids).order("created_at", { ascending: false }) : { data: [] };
    const last = new Map<string, any>();
    for (const l of logs ?? []) if (!last.has(l.directory_reel_id)) last.set(l.directory_reel_id, l);
    const { data: reports } = await sb.from("directory_reports").select("id, directory_reel_id, reason, reporter_email, created_at").is("resolved_at", null).order("created_at", { ascending: false });
    return {
      reels: rows.map((r: any) => ({
        id: r.id as string, adId: r.ad_id as string, brand_id: r.brand_id as string, status: r.status as DirStatus, tags: r.tags as string[], moods: r.moods as string[], poster: r.poster as string | null,
        updated: r.updated_at as string, note: r.review_note as string | null, brand: r.directory_brands?.name as string, slug: r.directory_brands?.slug as string,
        website: r.directory_brands?.website_url as string | null, category: r.directory_brands?.category as string, description: r.directory_brands?.description as string | null,
        approved: !!r.directory_brands?.first_approved_at, inShowcase: !!r.in_showcase, showcaseOrder: (r.showcase_order ?? null) as number | null, ad: (r.title as string | null) ?? (r.projects?.name as string) ?? "Untitled",
        permission: (last.get(r.id) ?? null) as null | { full_name: string; job_title: string | null; email: string; created_at: string; wording_version: string; action: string },
      })),
      reports: ((reports ?? []) as any[]).map((x) => ({ id: x.id as string, reelId: x.directory_reel_id as string, reason: x.reason as string, email: x.reporter_email as string | null, created: x.created_at as string })),
    };
  });

export const reviewDirectoryReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    id: z.string().uuid(),
    action: z.enum(["approve", "reject", "hide", "review", "edit"]),
    reason: z.string().trim().max(500).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    moods: z.array(z.string().trim().toLowerCase().max(30)).max(60).optional(),
    description: z.string().trim().max(REEL_DESCRIPTION_MAX).optional(),
    category: z.enum(CATEGORIES).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { data: reel } = await sb.from("directory_reels").select("id, brand_id").eq("id", data.id).single();
    const { brandOwnerEmail, sendDirectoryEmail, SITE } = await import("./directory.server");
    if (data.tags || data.moods || data.description !== undefined) {
      const { error } = await sb.from("directory_reels").update({ ...(data.tags ? { tags: data.tags.map((t) => t.toLowerCase()) } : {}), ...(data.moods ? { moods: await cleanMoods(sb, data.moods) } : {}), ...(data.description !== undefined ? { description: data.description || null } : {}) }).eq("id", data.id);
      if (error) throw new Error(error.message);
    }
    if (data.category) await sb.from("directory_brands").update({ category: data.category }).eq("id", reel.brand_id);
    if (data.action === "edit") return { ok: true };
    const patch =
      data.action === "approve" ? { status: "live", review_note: null, hidden_reason: null }
      : data.action === "reject" ? { status: "private", review_note: data.reason || null }
      : data.action === "review" ? { status: "in_review" }
      : { status: "hidden", hidden_reason: "admin", in_showcase: false, showcase_order: null, showcase_at: null, showcase_by: null };
    if (data.action === "reject" && !data.reason) throw new Error("Add a short reason.");
    if (data.action === "approve") await sb.from("directory_brands").update({ first_approved_at: new Date().toISOString() }).eq("id", reel.brand_id).is("first_approved_at", null);
    const { error } = await sb.from("directory_reels").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    if (data.action === "approve" || data.action === "reject") {
      const o = await brandOwnerEmail(reel.brand_id);
      if (o?.email) {
        const page = `${SITE}/directory/${o.slug}`;
        await sendDirectoryEmail(o.email, `dir-${data.action}-${data.id}-${Date.now()}`, data.action === "approve"
          ? { subject: "Your reel is live in the Directory", heading: "Your reel is live in the Directory", paragraphs: [`People can now find ${o.name}'s reel in Gravity Pants search and on your brand page. New reels you share from now on go live straight away.`], buttonLabel: "See your reel", buttonUrl: `${page}?reel=${data.id}`, secondaryLabel: "Open your brand page", secondaryUrl: page }
          : { subject: "Your reel wasn't added to the Directory", heading: "Your reel needs a change", paragraphs: [`We couldn't add ${o.name}'s reel to the Directory yet.`, `Reason: ${data.reason}`, "Make the change and share it again from the Share step."], buttonLabel: "Open Reels", buttonUrl: `${SITE}/app/reels` });
      }
    }
    return { ok: true };
  });

export const resolveReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { error } = await sb.from("directory_reports").update({ resolved_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: list every Directory brand with its page address. */
export const listDirectoryBrands = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { data, error } = await sb.from("directory_brands").select("id, name, slug, website_url, category, first_approved_at, workspaces(name)").order("name");
    if (error) throw new Error(error.message);
    return ((data ?? []) as any[]).map((b) => ({
      id: b.id as string, name: b.name as string, slug: b.slug as string, website: b.website_url as string | null,
      category: b.category as string, approved: !!b.first_approved_at, workspace: b.workspaces?.name as string | null,
    }));
  });

/** Admin: change any brand's Directory address. Old address redirects for 12 months. */
export const adminSaveBrandSlug = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().regex(/^[a-z0-9-]{3,30}$/), brandId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { data: st } = await sb.rpc("slug_status", { _slug: data.slug, _brand: data.brandId });
    if (st !== "available") throw new Error(st === "yours" ? "That's already this brand's address." : "That address is taken. Try another.");
    const { data: b } = await sb.from("directory_brands").select("slug").eq("id", data.brandId).single();
    const { error: hErr } = await sb.from("directory_slug_history").insert({ brand_id: data.brandId, old_slug: b.slug });
    if (hErr) throw new Error(hErr.message);
    const { error } = await sb.from("directory_brands").update({ slug: data.slug }).eq("id", data.brandId);
    if (error) throw new Error(error.message);
    return { slug: data.slug };
  });

/** Admin: full settings for one brand page and its reels. */
/** Staff review and explicit approval of a latest export, including editorial brands. */
export const adminReviewLatestExport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { latestStaffReplacement } = await import("./staff-replacement.server");
    const sb = supabaseAdmin as any;
    const { reel, source } = await latestStaffReplacement(sb, data.id);
    const sign = async (path: string | null): Promise<string | null> => {
      if (!path) return null;
      if (!path.startsWith(POSTER_PREFIX)) return path;
      const { data: signed, error } = await sb.storage.from("media").createSignedUrl(path.slice(POSTER_PREFIX.length), 600);
      if (error || !signed?.signedUrl) throw new Error("Couldn't load the video for review. Try again.");
      return signed.signedUrl;
    };
    return { source, current: (reel.video_url ?? null) as string | null, live: await sign(reel.video_url), proposed: await sign(source) };
  });

export const adminReplaceLatestExport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), source: z.string().max(1000), current: z.string().max(1000).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { replaceStaffReel } = await import("./staff-replacement.server");
    const sb = supabaseAdmin as any;
    const result = await replaceStaffReel(sb, data.id, data.source, data.current);
    await sb.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "reel.update.replace_latest", workspace_id: result.workspace, target: data.id, reason: result.source });
    return { ok: true };
  });

export const adminBrandDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ brandId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { data: b, error } = await sb.from("directory_brands").select("id, name, slug, website_url, category, subcategory_id, description, logo_url, moods, first_approved_at, plan_ended_at, created_at, affiliated, status").eq("id", data.brandId).single();
    if (error) throw new Error(error.message);
    const { data: reels } = await sb.from("directory_reels").select("id, ad_id, title, display_title, description, status, tags, moods, formats, poster_url, published_at, review_note, hidden_reason, in_showcase, showcase_order, projects(name)").eq("brand_id", b.id).order("created_at", { ascending: false });
    const { data: siteRows } = await sb.from("site_reels").select("id, title, display_title, published").eq("brand_id", b.id).order("sort_order");
    const signed = await signPosters((reels ?? []) as any[]);
    return {
      brand: { id: b.id as string, name: b.name as string, slug: b.slug as string, website: (b.website_url ?? "") as string, category: b.category as string, subcategoryId: (b.subcategory_id ?? null) as string | null, description: (b.description ?? "") as string, moods: (b.moods ?? []) as string[], logo: await signLogo(b.logo_url), approved: b.first_approved_at as string | null, planEnded: b.plan_ended_at as string | null, affiliated: !!b.affiliated, status: b.status as "draft" | "live" },
      siteReels: ((siteRows ?? []) as any[]).map((r) => ({ id: r.id as string, title: r.title as string, displayTitle: (r.display_title ?? "") as string, published: !!r.published })),
      reels: signed.map((r: any) => ({ id: r.id as string, title: (r.title ?? r.projects?.name ?? "Untitled") as string, displayTitle: (r.display_title ?? "") as string, description: (r.description ?? "") as string, ad: (r.projects?.name ?? "Removed ad") as string, status: r.status as DirStatus, tags: (r.tags ?? []) as string[], moods: (r.moods ?? []) as string[], formats: (r.formats ?? []) as string[], poster: r.poster as string | null, published: r.published_at as string | null, note: (r.review_note ?? r.hidden_reason ?? null) as string | null, inShowcase: !!r.in_showcase, showcaseOrder: (r.showcase_order ?? null) as number | null })),
    };
  });

/** Admin: edit a brand page's name, website, category and description. */
export const adminSaveBrand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    brandId: z.string().uuid(), name: z.string().trim().min(1).max(BRAND_NAME_MAX),
    website: z.string().trim().max(200).refine((v) => !v || /^https?:\/\//.test(v), "Website must start with http:// or https://"),
    category: z.enum(CATEGORIES), description: z.string().trim().max(BRAND_DESCRIPTION_MAX),
    moods: z.array(z.string().trim().toLowerCase().max(30)).max(BRAND_MOODS_MAX).default([]),
    ...brandPublicationFields,
    subcategoryId: z.string().uuid().nullable().optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { data: category, error: categoryError } = await sb.from("categories").select("id").eq("name", data.category).single();
    if (categoryError) throw new Error(categoryError.message);
    const { data: current, error: currentError } = await sb.from("directory_brands").select("category_id,subcategory_id").eq("id", data.brandId).single();
    if (currentError) throw new Error(currentError.message);
    const subcategoryId = data.subcategoryId !== undefined ? data.subcategoryId : current.category_id === category.id ? current.subcategory_id : null;
    if (subcategoryId) {
      const { data: child, error: childError } = await sb.from("categories").select("parent_id,visibility").eq("id", subcategoryId).single();
      if (childError || !validSubcategory(child, category.id)) throw new Error("Choose a subcategory within the selected category.");
    }
    const { error } = await sb.from("directory_brands").update({ name: data.name, website_url: data.website || null, category: data.category, category_id: category.id, subcategory_id: subcategoryId, description: data.description || null, moods: await cleanMoods(sb, data.moods), ...(data.affiliated !== undefined ? { affiliated: data.affiliated } : {}), ...(data.status ? { status: data.status } : {}) }).eq("id", data.brandId);
    if (error) throw new Error(error.message);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: auditError } = await supabaseAdmin.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "brand.update", target: data.brandId });
    if (auditError) throw new Error(auditError.message);
    return { ok: true };
  });

/** Admin: rename any Directory reel's public title. */
export const adminRenameReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reelId: z.string().uuid(), title: z.string().trim().min(1).max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { error } = await sb.from("directory_reels").update({ title: data.title }).eq("id", data.reelId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin: set the title Aimanté shows for a Directory or website reel (empty = brand name). */
export const adminSetAimanteTitle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reelId: z.string().uuid(), kind: z.enum(["directory", "site"]), displayTitle: z.string().trim().max(60) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from(data.kind === "site" ? "site_reels" : "directory_reels").update({ display_title: data.displayTitle || null }).eq("id", data.reelId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Admin, one-off: move every reel video still pointing into exports/ to its pinned <ws>/directory/ copy. */
export const pinAllDirectoryVideos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { pinReelVideo } = await import("./directory.server");
    const sb = supabaseAdmin as any;
    const { data: rows } = await sb.from("directory_reels").select("id, ad_id, directory_brands(workspace_id)").like("video_url", "%/exports/%");
    let pinned = 0, missing = 0, failed = 0;
    for (const r of rows ?? []) {
      try {
        const v = await pinReelVideo(sb, r.directory_brands?.workspace_id, r.ad_id);
        if (!v) { missing++; continue; }
        const { error } = await sb.from("directory_reels").update({ video_url: v }).eq("id", r.id);
        if (error) throw error;
        pinned++;
      } catch (e) { console.error("pin reel video failed", r.id, e); failed++; }
    }
    await sb.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "directory_videos_pin", target: `pinned ${pinned}, missing ${missing}, failed ${failed}` });
    return { pinned, missing, failed };
  });

/** Admin: feature (or unfeature) a live Directory reel on the Gravity Pants Showcase and Examples pages. */
export const setReelFeatured = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reelId: z.string().uuid(), featured: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { featurePatch } = await import("@/lib/site/featured-reels");
    const { data: isAdmin } = await (context.supabase as any).rpc("is_platform_admin");
    if (!isAdmin) { const { notFound } = await import("@tanstack/react-router"); throw notFound(); }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: reel } = await sb.from("directory_reels").select("id, status").eq("id", data.reelId).maybeSingle();
    let maxOrder = 0;
    if (data.featured) {
      const [{ data: s }, { data: d }] = await Promise.all([
        sb.from("site_reels").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle(),
        sb.from("directory_reels").select("showcase_order").not("showcase_order", "is", null).order("showcase_order", { ascending: false }).limit(1).maybeSingle(),
      ]);
      maxOrder = Math.max(Number(s?.sort_order ?? 0), Number(d?.showcase_order ?? 0));
    }
    const patch = featurePatch({ isAdmin: true, featured: data.featured, status: reel?.status ?? null, maxOrder, adminId: context.userId, now: new Date().toISOString() });
    const { error } = await sb.from("directory_reels").update(patch).eq("id", data.reelId);
    if (error) throw new Error(error.message);
    await sb.from("admin_audit_log").insert({ admin_user_id: context.userId, action: data.featured ? "directory_reel.feature" : "directory_reel.unfeature", target: data.reelId });
    return { ok: true };
  });

/** Staff-only transactional deletion; the database rechecks publication and preserves permissions. */
export const adminDeleteBrand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ brandId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: deleted, error } = await supabaseAdmin.rpc("admin_delete_draft_brand", { _brand: data.brandId, _admin: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true, deleted: deleted === true };
  });

/** Admin: delete a Directory reel for good (the client's ad itself is untouched). */
export const adminDeleteReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reelId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { error } = await sb.from("directory_reels").delete().eq("id", data.reelId);
    if (error) throw new Error(error.message);
    await sb.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "directory_reel_delete", target: data.reelId });
    return { ok: true };
  });

/** Admin: move a Directory reel to another brand page. */
export const adminMoveReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ reelId: z.string().uuid(), brandId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { error } = await sb.from("directory_reels").update({ brand_id: data.brandId }).eq("id", data.reelId);
    if (error) throw new Error(error.message);
    await sb.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "directory_reel_move", target: `${data.reelId} -> ${data.brandId}` });
    return { ok: true };
  });

/* ---------------- admin: create brand pages, link site reels, hand over to a client */

/** Admin: workspaces a brand page can belong to (ones that don't already have a brand page). */
export const adminBrandWorkspaces = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const [{ data: ws }, { data: brands }, { data: bill }] = await Promise.all([
      admin.from("workspaces").select("id, name, owner_id, created_at").order("created_at", { ascending: false }).limit(1000),
      admin.from("directory_brands").select("workspace_id"),
      admin.from("workspace_billing").select("workspace_id, plan, status"),
    ]);
    const taken = new Set(((brands ?? []) as any[]).map((b) => b.workspace_id));
    const plan = new Map(((bill ?? []) as any[]).map((b) => [b.workspace_id, b.plan as string]));
    const emails = new Map<string, string>();
    try {
      const { data: u } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
      for (const x of u?.users ?? []) if (x.email) emails.set(x.id, x.email);
    } catch { /* emails are a convenience */ }
    return ((ws ?? []) as any[])
      .filter((w) => w.owner_id && !taken.has(w.id))
      .map((w) => ({ id: w.id as string, name: w.name as string, email: emails.get(w.owner_id) ?? null, plan: plan.get(w.id) ?? "none" }));
  });

/** Admin: create a brand page, either for a client workspace or as an editorial page. */
export const adminCreateBrand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => createBrandInput.parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    await assertAdmin(sb);
    const { data: st } = await sb.rpc("slug_status", { _slug: data.slug, _brand: null });
    if (st !== "available") throw new Error("That address is taken. Try another.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const website = data.website ? normalizeWebsite(data.website) : null;
    if (website) {
      const { data: brands, error } = await admin.from("directory_brands").select("website_url");
      if (error) throw new Error("Couldn't check existing shops. Try again.");
      if ((brands ?? []).some((b: { website_url: string | null }) => {
        try { return b.website_url && normalizeWebsite(b.website_url).key === website.key; } catch { return false; }
      })) throw new Error("That shop already has a brand page. Open it in Admin → Directory.");
    }
    const { data: category, error: categoryError } = await admin.from("categories").select("id").eq("name", data.category).single();
    if (categoryError) throw new Error("Choose an available category.");
    const moods = await cleanMoods(admin, data.moods);
    if (moods.length !== new Set(data.moods).size) throw new Error("Choose moods from the current list.");
    if (data.siteReelIds.length) {
      const { data: reels, error } = await admin.from("site_reels").select("id, brand_id").in("id", data.siteReelIds);
      if (error || reels?.length !== new Set(data.siteReelIds).size || reels.some((r: { brand_id: string | null }) => r.brand_id)) throw new Error("One of these reels is already linked or no longer available.");
    }
    let ws = data.workspaceId;
    if (ws) {
      const { data: workspace } = await admin.from("workspaces").select("id, owner_id").eq("id", ws).maybeSingle();
      if (!workspace?.owner_id) throw new Error("Choose an existing client workspace.");
      const { data: existing } = await admin.from("directory_brands").select("id").eq("workspace_id", ws).maybeSingle();
      if (existing) throw new Error("That workspace already has a brand page.");
    } else {
      const { data: w, error } = await admin.from("workspaces").insert({ name: `Editorial · ${data.name}`, owner_id: null }).select("id").single();
      if (error) throw new Error("Couldn't set up the editorial page");
      ws = w.id as string;
    }
    const { data: b, error } = await admin.from("directory_brands").insert({
      workspace_id: ws, name: data.name, slug: data.slug, category: data.category, category_id: category.id, moods,
      website_url: website?.url || null, description: data.description || null,
      first_approved_at: new Date().toISOString(), is_editorial: !data.workspaceId,
      affiliated: data.affiliated, status: data.status,
      creative_brief: data.creativeBrief ?? {}, default_tags: [...new Set(data.defaultTags)],
    }).select("id, slug").single();
    if (error) throw new Error(error.message);
    if (data.siteReelIds.length) await admin.from("site_reels").update({ brand_id: b.id }).in("id", data.siteReelIds);
    await admin.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "brand_create", workspace_id: ws, target: `directory_brands ${b.id}` });
    return { id: b.id as string, slug: b.slug as string };
  });

/** Admin: choose which website reels show on a brand page. */
export const adminSetBrandSiteReels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ brandId: z.string().uuid(), reelIds: z.array(z.string().uuid()).max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    await admin.from("site_reels").update({ brand_id: null }).eq("brand_id", data.brandId);
    if (data.reelIds.length) {
      const { error } = await admin.from("site_reels").update({ brand_id: data.brandId }).in("id", data.reelIds);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

/** Admin: hand a brand page over to a client's workspace (e.g. after they sign up and pick a plan). */
export const adminAssignBrandWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ brandId: z.string().uuid(), workspaceId: z.string().uuid(), keepEditorial: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: existing } = await admin.from("directory_brands").select("id").eq("workspace_id", data.workspaceId).maybeSingle();
    if (existing && existing.id !== data.brandId) throw new Error("That workspace already has a brand page.");
    const { data: old } = await admin.from("directory_brands").select("workspace_id").eq("id", data.brandId).single();
    const { error } = await admin.from("directory_brands").update({ workspace_id: data.workspaceId, is_editorial: data.keepEditorial, plan_ended_at: null }).eq("id", data.brandId);
    if (error) throw new Error(error.message);
    // Remove the placeholder editorial workspace if nothing else lives in it.
    const { data: oldWs } = await admin.from("workspaces").select("id, owner_id, name").eq("id", old.workspace_id).maybeSingle();
    if (oldWs && !oldWs.owner_id && String(oldWs.name).startsWith("Editorial · ")) {
      const { count } = await admin.from("projects").select("id", { count: "exact", head: true }).eq("workspace_id", oldWs.id);
      if (!count) { await admin.from("workspace_billing").delete().eq("workspace_id", oldWs.id); await admin.from("workspaces").delete().eq("id", oldWs.id); }
    }
    await admin.from("admin_audit_log").insert({ admin_user_id: context.userId, action: "brand_assign", workspace_id: data.workspaceId, target: `directory_brands ${data.brandId}` });
    return { ok: true };
  });

/** Admin: ownership and linked website reels for one brand page. */
export const adminBrandLinks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ brandId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase as any);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { data: b } = await admin.from("directory_brands").select("workspace_id, is_editorial, workspaces(name, owner_id)").eq("id", data.brandId).single();
    const { data: reels } = await admin.from("site_reels").select("id").eq("brand_id", data.brandId);
    return {
      workspaceName: (b?.workspaces?.name ?? null) as string | null,
      editorial: !!b?.is_editorial,
      placeholder: !b?.workspaces?.owner_id,
      siteReelIds: ((reels ?? []) as any[]).map((r) => r.id as string),
    };
  });

/* ---------------- faceted search (server-side filter, count, page) */

export const DIRECTORY_PAGE_SIZE = 12; // reels per page
/** Pages loaded automatically while scrolling after the first "Show more" click. */
export const DIRECTORY_AUTO_LOAD_PAGES = 3;
export type FacetedReel = {
  kind: "directory" | "site"; id: string; title: string; brand_id: string; brand_name: string; brand_slug: string;
  category: string; cat_slug: string; formats: string[]; moods: string[]; featured: boolean;
  poster: string | null; preview_url: string | null; video_url: string | null;
};
export type FacetedResult = {
  reels: FacetedReel[]; total: number; page: number; pageSize: number; hasMore: boolean;
  facets: { moods: Record<string, number>; categories: Record<string, number>; brands: Record<string, number> };
};
const slugList = z.array(z.string().trim().toLowerCase().max(60)).max(60).default([]);
export const facetedInput = z.object({
  q: z.string().max(200).default(""), moods: slugList, categories: slugList, brands: slugList,
  page: z.number().int().min(1).max(1000).default(1), pageSize: z.number().int().min(1).max(240).default(DIRECTORY_PAGE_SIZE),
  // Per-visit shuffle seed: same seed keeps pagination stable, a new visit reshuffles.
  seed: z.string().max(64).default(""),
});

/** One query for /directory: OR within a filter, AND across filters, disjunctive facet counts. */
export const searchDirectory = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => facetedInput.parse(d ?? {}))
  .handler(async ({ data }): Promise<FacetedResult> => {
    const { publicClient } = await import("@/lib/site/reels.server");
    const { data: r, error } = await (publicClient() as any).rpc("directory_faceted_search", {
      q: data.q, f_moods: data.moods, f_categories: data.categories, f_brands: data.brands, page: data.page, page_size: data.pageSize, seed: data.seed,
    });
    if (error) throw new Error(error.message);
    const res = r as any;
    const rows = (res.reels ?? []) as any[];
    const signed = await signPosters(rows.filter((x) => x.kind === "directory"));
    const site = rows.filter((x) => x.kind === "site");
    const sitePaths = site.flatMap((x) => [x.poster_url, x.video_url]).filter((u: string | null) => u?.startsWith("site-reels:")).map((u: string) => u.slice(11));
    const sm = new Map<string, string>();
    if (sitePaths.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: s } = await supabaseAdmin.storage.from("site-reels").createSignedUrls(sitePaths, PUBLIC_LINK_SECONDS);
      for (const x of s ?? []) if (x.path && x.signedUrl) sm.set(x.path, x.signedUrl);
    }
    const sign = (u: string | null) => (u?.startsWith("site-reels:") ? sm.get(u.slice(11)) ?? null : u);
    // Directory reel videos live in private media storage; sign them so players get a playable link.
    const dirVideoPaths = rows.filter((x) => x.kind === "directory" && x.video_url?.startsWith(POSTER_PREFIX)).map((x) => (x.video_url as string).slice(POSTER_PREFIX.length));
    const dv = new Map<string, string>();
    if (dirVideoPaths.length) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: s } = await supabaseAdmin.storage.from("media").createSignedUrls(dirVideoPaths, PUBLIC_LINK_SECONDS);
      for (const x of s ?? []) if (x.path && x.signedUrl) dv.set(x.path, x.signedUrl);
    }
    const signDirVideo = (u: string | null) => (u?.startsWith(POSTER_PREFIX) ? dv.get(u.slice(POSTER_PREFIX.length)) ?? null : u ?? null);
    const byId = new Map(signed.map((x) => [x.id as string, x.poster]));
    const reels: FacetedReel[] = rows.map((x) => ({
      kind: x.kind, id: x.id, title: x.title, brand_id: x.brand_id, brand_name: x.brand_name, brand_slug: x.brand_slug,
      category: x.category, cat_slug: x.cat_slug, formats: x.formats ?? [], moods: x.moods ?? [], featured: !!x.featured,
      poster: x.kind === "site" ? sign(x.poster_url) : byId.get(x.id) ?? null,
      preview_url: x.preview_url ?? null, video_url: x.kind === "site" ? sign(x.video_url) : signDirVideo(x.video_url),
    }));
    // Every category is listed, even with 0 reels, so the UI can say "Coming soon".
    const categories: Record<string, number> = {};
    for (const c of CATEGORIES) { const s = categorySlug(c); categories[s] = Number(res.categories?.[s] ?? 0); }
    const total = Number(res.total ?? 0);
    return {
      reels, total, page: res.page, pageSize: res.pageSize, hasMore: res.page * res.pageSize < total,
      facets: { moods: res.moods ?? {}, categories, brands: res.brands ?? {} },
    };
  });

export type PendingStatus = "none" | "in_review" | "declined";

/** Owner: submit the ad's newest export as a replacement for its live reel. The live version stays public until staff approve. */
export const submitReelUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ adId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: reel } = await sb.from("directory_reels").select("id, status, directory_brands(workspace_id)").eq("ad_id", data.adId).maybeSingle();
    if (!reel) throw new Error("This reel isn't published.");
    if (reel.status !== "live") throw new Error("Only live reels can be updated. Share it again instead.");
    const ws = reel.directory_brands?.workspace_id as string;
    const { data: isMember } = await sb.rpc("is_workspace_member", { _ws: ws });
    if (!isMember) throw new Error("You can't update this reel.");
    const { findLatestVideo } = await import("./directory.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const src = await findLatestVideo(admin, ws, data.adId);
    if (!src) throw new Error("Export an MP4 of this ad first, then submit the update.");
    const { reelMediaPath } = await import("./published-media");
    const dest = reelMediaPath(ws, data.adId, crypto.randomUUID(), 'pending');
    const store = admin.storage.from("media");
    const { error: cpErr } = await store.copy(src.slice(POSTER_PREFIX.length), dest);
    if (cpErr) throw new Error("Couldn't save the new version. Try again.");
    const { error } = await sb.from("directory_reels").update({ pending_video_url: `${POSTER_PREFIX}${dest}`, pending_status: "in_review", pending_submitted_at: new Date().toISOString(), pending_note: null }).eq("id", reel.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Owner: cancel a pending update; the live version is unchanged. */
export const cancelReelUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ adId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { error } = await sb.from("directory_reels").update({ pending_status: "none", pending_video_url: null, pending_submitted_at: null, pending_note: null }).eq("ad_id", data.adId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Staff: pending updates with signed links to the live and proposed videos. */
export const listReelUpdates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data } = await sb.from("directory_reels").select("id, title, video_url, pending_video_url, pending_submitted_at, directory_brands(name)").eq("pending_status", "in_review").eq("status", "live").order("pending_submitted_at");
    const rows = (data ?? []) as any[];
    const paths = rows.flatMap((r) => [r.video_url, r.pending_video_url]).filter((p: string | null) => p?.startsWith(POSTER_PREFIX)).map((p: string) => p.slice(POSTER_PREFIX.length));
    const signed = new Map<string, string>();
    if (paths.length) {
      const { data: s } = await sb.storage.from("media").createSignedUrls(paths, 3600);
      for (const x of s ?? []) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl);
    }
    const sign = (p: string | null) => (p?.startsWith(POSTER_PREFIX) ? signed.get(p.slice(POSTER_PREFIX.length)) ?? null : null);
    return rows.map((r) => ({ id: r.id as string, title: (r.title ?? "Untitled") as string, brand: (r.directory_brands?.name ?? "") as string, submitted: r.pending_submitted_at as string, live: sign(r.video_url), proposed: sign(r.pending_video_url) }));
  });

/** Staff: approve (replace the live video, keeping URL, saves, permissions and placements) or decline a pending update. */
export const decideReelUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), action: z.enum(["approve", "decline"]), note: z.string().trim().max(500).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: r } = await sb.from("directory_reels").select("id, ad_id, status, pending_status, pending_video_url, directory_brands(workspace_id)").eq("id", data.id).single();
    if (!r || r.pending_status !== "in_review") throw new Error("This update isn't waiting for review.");
    if (data.action === "decline") {
      const { error } = await sb.from("directory_reels").update({ pending_status: "declined", pending_note: data.note || null }).eq("id", r.id);
      if (error) throw new Error(error.message);
    } else {
      if (r.status !== "live" || !r.pending_video_url) throw new Error("This reel is no longer live.");
      // The reviewed file already lives outside exports and has an immutable address.
      // Keep the old live file intact, and drop any preview clip from that older version.
      const { approvedReelMedia } = await import("./published-media");
      const { error } = await sb.from("directory_reels").update(approvedReelMedia(r)).eq("id", r.id);
      if (error) throw new Error(error.message);
    }
    await sb.from("admin_audit_log").insert({ admin_user_id: context.userId, action: `reel.update.${data.action}`, workspace_id: r.directory_brands?.workspace_id ?? null, target: r.id, reason: data.note || null });
    return { ok: true };
  });

/** Public: the newest approved, visible brands (for "New on Aimanté"). */
export const listNewBrands = createServerFn({ method: "GET" }).handler(async () => {
  const { publicClient } = await import("@/lib/site/reels.server");
  const { data, error } = await (publicClient() as any).from("directory_brands").select("id, name, slug, category, logo_url, first_approved_at").eq("status", "live").not("first_approved_at", "is", null).order("first_approved_at", { ascending: false }).limit(8);
  if (error) { console.error(error); return [] as { id: string; name: string; slug: string; category: string; logo: string | null }[]; }
  return Promise.all(((data ?? []) as any[]).map(async (b) => ({ id: b.id as string, name: b.name as string, slug: b.slug as string, category: b.category as string, logo: (await signLogo(b.logo_url)) as string | null })));
});
