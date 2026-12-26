import { keepsReel, movePaths, pathsUnder } from "./reel-retention";

const BUCKETS = ["media", "reel-thumbnails", "brand-assets"] as const;
const PROJECT_COLS = "id, logo, thumbnail_url, thumb_path, preview_path, end_card, template_id";
const FRAME_COLS = "id, photo, format_overrides";
const REEL_COLS = "id, ad_id, status, in_showcase, template_id, poster_url, preview_url, video_url, pending_video_url";

function check<T>(r: { data?: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(`Couldn't keep published reels: ${r.error.message}`);
  return r.data as T;
}

async function listTree(store: any, prefix: string): Promise<string[]> {
  const { data } = await store.list(prefix, { limit: 1000 });
  const out: string[] = [];
  for (const f of data ?? []) {
    const p = `${prefix}/${f.name}`;
    if (f.id) out.push(p); else out.push(...(await listTree(store, p)));
  }
  return out;
}

/**
 * Shared by owner workspace deletion, Delete My Account and staff client deletion.
 * Brands with live, in-review or Showcase reels (or website reels) move to their own editorial
 * workspace with those reels' ads; every file the kept rows reference, per-size photos and the
 * ad's saved exports included, is copied to the editorial workspace and references are rewritten,
 * so wiping the old workspace's files afterwards leaves the reels intact.
 * Callers keep their own authorization and billing checks and must run this before deleting files.
 */
export async function preserveWorkspaceReels(db: any, ws: string): Promise<{ brands: number; reels: number; files: number }> {
  const brands = check<any[]>(await db.from("directory_brands").select("id, name, logo_url").eq("workspace_id", ws)) ?? [];
  let keptBrands = 0, keptReels = 0, files = 0;
  for (const b of brands) {
    const reels = check<any[]>(await db.from("directory_reels").select(REEL_COLS).eq("brand_id", b.id)) ?? [];
    const kept = reels.filter(keepsReel);
    const site = check<any[]>(await db.from("site_reels").select("id").eq("brand_id", b.id).limit(1)) ?? [];
    if (!kept.length && !site.length) continue;

    const ed = check<{ id: string }>(await db.from("workspaces").insert({ name: `Editorial · ${b.name}`, owner_id: null }).select("id").single()).id;
    const ownTemplates = new Set((check<any[]>(await db.from("templates").select("id").eq("workspace_id", ws)) ?? []).map((t) => t.id));
    const adIds = [...new Set(kept.map((r) => r.ad_id).filter(Boolean))] as string[];
    const projects = adIds.length ? check<any[]>(await db.from("projects").select(PROJECT_COLS).in("id", adIds).eq("workspace_id", ws)) ?? [] : [];
    const frames = projects.length ? check<any[]>(await db.from("frames").select(FRAME_COLS).in("project_id", projects.map((p) => p.id))) ?? [] : [];

    // Copy every referenced file before any row points at the new location.
    const paths = new Set<string>([...pathsUnder([projects, frames, kept, b.logo_url], ws)]);
    for (const p of projects) for (const f of await listTree(db.storage.from("media"), `${ws}/exports/${p.id}`)) paths.add(f);
    for (const path of paths) {
      for (const bucket of BUCKETS) {
        const { error } = await db.storage.from(bucket).copy(path, movePaths(path, ws, ed));
        if (!error) { files++; break; }
      }
    }

    for (const p of projects) {
      const { id, template_id, ...cols } = p;
      check(await db.from("projects").update({ ...movePaths(cols, ws, ed), workspace_id: ed, brand_kit_id: null,
        template_id: ownTemplates.has(template_id) ? null : template_id }).eq("id", id));
    }
    for (const f of frames) {
      const { id, ...cols } = f;
      check(await db.from("frames").update(movePaths(cols, ws, ed)).eq("id", id));
    }
    for (const r of kept) {
      const { id, ad_id, status, in_showcase, template_id, ...cols } = r;
      check(await db.from("directory_reels").update({ ...movePaths(cols, ws, ed),
        template_id: ownTemplates.has(template_id) ? null : template_id }).eq("id", id));
    }
    const dropped = reels.filter((r) => !keepsReel(r)).map((r) => r.id);
    if (dropped.length) check(await db.from("directory_reels").delete().in("id", dropped));
    check(await db.from("directory_brands").update({ workspace_id: ed, is_editorial: true, logo_url: movePaths(b.logo_url, ws, ed) }).eq("id", b.id));
    keptBrands++; keptReels += kept.length;
  }
  return { brands: keptBrands, reels: keptReels, files };
}

/** Removes every stored file of a deleted workspace through the Storage API (storage refuses direct SQL deletes). Run after `preserveWorkspaceReels`. */
export async function removeWorkspaceFiles(db: any, ws: string): Promise<{ failed: number }> {
  let failed = 0;
  for (const bucket of BUCKETS) {
    const store = db.storage.from(bucket);
    const paths = await listTree(store, ws);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await store.remove(paths.slice(i, i + 100));
      if (error) failed += Math.min(100, paths.length - i);
    }
  }
  return { failed };
}
