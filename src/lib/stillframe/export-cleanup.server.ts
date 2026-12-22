// Daily clean-up of expired export folders (<workspace_id>/exports/<project>/<stamp>/…) in private media storage.
// Runs only from the scheduled workflow; there is deliberately no URL that triggers it.
import { isExpiredExportFolder } from "./export-cleanup";

const BUCKET = "media";
const MAX_FOLDERS = 2000;

async function store() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin.storage.from(BUCKET);
}

/** Export folders older than 30 days at `nowMs`, across every workspace. */
export async function findExpiredExportFolders(nowMs: number): Promise<string[]> {
  const s = await store();
  const out: string[] = [];
  const { data: roots, error } = await s.list("", { limit: 1000 });
  if (error) throw new Error(`Could not list storage: ${error.message}`);
  const prefixes = ["exports", ...(roots ?? []).filter((r) => !r.id && r.name !== "exports").map((r) => `${r.name}/exports`)];
  for (const root of prefixes) {
    const { data: projects } = await s.list(root, { limit: 1000 });
    for (const p of projects ?? []) {
      if (p.id) continue;
      const { data: stamps } = await s.list(`${root}/${p.name}`, { limit: 1000 });
      for (const st of stamps ?? []) {
        if (st.id || !isExpiredExportFolder(st.name, nowMs)) continue;
        out.push(`${root}/${p.name}/${st.name}`);
        if (out.length >= MAX_FOLDERS) return out;
      }
    }
  }
  return out;
}

/** Deletes the files in the given export folders; each is re-checked against the 30-day rule first. */
export async function removeExportFolders(dirs: string[], nowMs: number): Promise<number> {
  const s = await store();
  let removed = 0;
  for (const dir of dirs) {
    const parts = dir.split("/");
    const stamp = parts[parts.length - 1] ?? "";
    if (!parts.includes("exports") || !isExpiredExportFolder(stamp, nowMs)) continue;
    const { data: files } = await s.list(dir, { limit: 1000 });
    const paths = (files ?? []).filter((f) => f.id).map((f) => `${dir}/${f.name}`);
    if (!paths.length) continue;
    const { error } = await s.remove(paths);
    if (!error) removed += paths.length;
  }
  return removed;
}
