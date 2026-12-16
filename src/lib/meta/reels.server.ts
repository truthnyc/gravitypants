// Title and thumbnail for reels that Meta ads were made from (meta_objects.reel_id), so Results rows link to their reel page.
import { mainPhoto } from "@/lib/stillframe/main-photo";
import type { ReelLink } from "./reporting";

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function reelLinks(admin: any, workspaceId: string, ids: string[]): Promise<Map<string, ReelLink>> {
  const out = new Map<string, ReelLink>();
  if (!ids.length) return out;
  const { storageRef } = await import("@/lib/stillframe/brand-home.functions");
  const sign = async (ref: string | null | undefined, fallbackBucket: "media" | null = null) => {
    if (!ref) return null;
    if (/^https:/.test(ref)) return ref;
    const r = storageRef(ref) ?? (fallbackBucket ? { bucket: fallbackBucket, path: ref } : null);
    if (!r || !r.path.startsWith(`${workspaceId}/`)) return null;
    return (await admin.storage.from(r.bucket).createSignedUrl(r.path, 3600)).data?.signedUrl ?? null;
  };
  const [{ data: projects }, { data: dirs }, { data: sites }, { data: frames }] = await Promise.all([
    admin.from("projects").select("id, name, primary_format").eq("workspace_id", workspaceId).in("id", ids),
    admin.from("directory_reels").select("id, display_title, title, poster_url, brand_id").in("id", ids),
    admin.from("site_reels").select("id, display_title, title, poster_url, brand_id").in("id", ids),
    admin.from("frames").select("project_id, photo, format_overrides, sort_order").in("project_id", ids).order("sort_order").limit(ids.length * 20),
  ]);
  const brandIds = [...new Set([...(dirs ?? []), ...(sites ?? [])].map((r: any) => r.brand_id))];
  const { data: brands } = brandIds.length ? await admin.from("directory_brands").select("id").eq("workspace_id", workspaceId).in("id", brandIds) : { data: [] };
  const ownBrand = new Set((brands ?? []).map((b: any) => b.id));
  const first = new Map<string, string>();
  // Photos are independent by size: use what the first slide shows at the reel's main size.
  const mainOf = new Map<string, string | null>((projects ?? []).map((p: any) => [p.id as string, p.primary_format as string | null]));
  for (const f of frames ?? []) {
    if (first.has(f.project_id)) continue;
    const ph = mainPhoto(f, mainOf.get(f.project_id));
    const ref = ph.url ?? ph.path;
    if (ref) first.set(f.project_id, ref);
  }
  await Promise.all([
    ...(projects ?? []).map(async (p: any) => out.set(p.id, { key: `own:${p.id}`, title: p.name || "Untitled ad", thumb: await sign(first.get(p.id)?.replace(/^media:/, ""), "media").catch(() => null) })),
    ...(dirs ?? []).filter((r: any) => ownBrand.has(r.brand_id)).map(async (r: any) => out.set(r.id, { key: `dir:${r.id}`, title: r.display_title || r.title || "Reel", thumb: await sign(r.poster_url).catch(() => null) })),
    ...(sites ?? []).filter((r: any) => ownBrand.has(r.brand_id)).map(async (r: any) => out.set(r.id, { key: `site:${r.id}`, title: r.display_title || r.title || "Reel", thumb: await sign(r.poster_url).catch(() => null) })),
  ]);
  return out;
}
