import { placeholderBlock, placeholderBlockMessage } from "@/lib/stillframe/placeholder-text";

/** Called only after workspace authorization; source projects must belong to that workspace too. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function reelPlaceholderGuard(db: any, workspaceId: string, key: string) {
  const [kind, id] = key.split(":");
  let projectId = kind === "own" ? id : null;
  if (kind === "dir") {
    const { data: reel, error } = await db.from("directory_reels").select("ad_id, brand_id").eq("id", id).maybeSingle();
    if (error) throw new Error("Couldn't check this reel's text. Try again.");
    if (reel?.brand_id) {
      const { data: brand } = await db.from("directory_brands").select("workspace_id").eq("id", reel.brand_id).maybeSingle();
      if (brand?.workspace_id === workspaceId) projectId = reel.ad_id;
    }
  }
  // Legacy site reels are completed media, with no linked editable project or frames.
  if (!projectId) return { issues: [], blocked: false, editId: null, error: null };
  const { data: project, error: projectError } = await db.from("projects").select("id, formats").eq("id", projectId).eq("workspace_id", workspaceId).maybeSingle();
  if (projectError) throw new Error("Couldn't check this reel's text. Try again.");
  if (!project) return { issues: [], blocked: false, editId: null, error: null };
  const { data: frames, error } = await db.from("frames").select("headline, subline, format_overrides, sort_order").eq("project_id", project.id).order("sort_order");
  if (error) throw new Error("Couldn't check this reel's text. Try again.");
  const result = placeholderBlock(frames ?? [], "meta", project.formats);
  return { ...result, editId: project.id as string, error: result.blocked ? placeholderBlockMessage([...new Set(result.issues.map((issue) => issue.photo))]) : null };
}