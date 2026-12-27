import { PREVIEW_MAX_BYTES, type PreviewMedia } from "./marketing-send";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type OutreachSource = { id: string; name: string; brand: string };
export type OutreachReelDetail = { invitation: { id: string; brand: string; previewPath: string | null; previewUrl: string | null; previewError: string | null; approved: boolean }; source: OutreachSource | null; projects: OutreachSource[]; hasMore: boolean };

export async function outreachReelDetail(db: any, id: string, search: string, page: number): Promise<OutreachReelDetail> {
  const { data: invitation, error } = await db.from("brand_outreach").select("id,brand,preview_path,preview_project_id,approved_at").eq("id", id).maybeSingle();
  if (error || !invitation) throw new Error("This invitation couldn't be found.");
  let previewUrl: string | null = null;
  let previewError: string | null = null;
  if (invitation.preview_path) {
    const signed = await db.storage.from("outreach-previews").createSignedUrl(invitation.preview_path, 600);
    previewUrl = signed.data?.signedUrl ?? null;
    if (signed.error || !previewUrl) previewError = "Couldn't load the sent reel. Try again.";
  }
  const offset = (page - 1) * 20;
  let query = db.from("projects").select("id,name,workspace_id,updated_at").is("deleted_at", null).eq("is_template", false);
  if (search.trim()) query = query.ilike("name", `%${search.trim().replace(/[%_\\]/g, "\\$&")}%`);
  const { data: projects, error: projectError } = await query.order("updated_at", { ascending: false }).order("id").range(offset, offset + 20);
  if (projectError) throw new Error("Couldn't load reels. Try again.");
  const { data: source, error: sourceError } = invitation.preview_project_id
    ? await db.from("projects").select("id,name,workspace_id").eq("id", invitation.preview_project_id).is("deleted_at", null).maybeSingle()
    : { data: null, error: null };
  if (sourceError) throw new Error("Couldn't load the original reel. Try again.");
  const ids = [...new Set([...(projects ?? []).map((p: any) => p.workspace_id), source?.workspace_id].filter(Boolean))];
  const { data: brands, error: brandError } = ids.length ? await db.from("workspaces").select("id,name").in("id", ids) : { data: [], error: null };
  if (brandError) throw new Error("Couldn't load reel brands. Try again.");
  const names = new Map((brands ?? []).map((b: any) => [b.id, b.name]));
  const item = (p: any) => ({ id: p.id as string, name: p.name as string, brand: (names.get(p.workspace_id) ?? "") as string });
  return { invitation: { id: invitation.id as string, brand: invitation.brand as string, previewPath: invitation.preview_path as string | null, previewUrl, previewError, approved: !!invitation.approved_at }, source: source ? item(source) : null, projects: (projects ?? []).slice(0, 20).map(item), hasMore: (projects ?? []).length > 20 };
}

/** Explicit staff choice, not a guess based on an uploaded file's name. Reuse audited, time-limited support editing. */
export async function openOutreachReel(db: any, admin: string, id: string, projectId: string) {
  const { data: invitation, error } = await db.from("brand_outreach").select("id,brand").eq("id", id).maybeSingle();
  if (error || !invitation) throw new Error("This invitation couldn't be found.");
  const { data: project, error: projectError } = await db.from("projects").select("id,workspace_id,name").eq("id", projectId).is("deleted_at", null).eq("is_template", false).maybeSingle();
  if (projectError || !project) throw new Error("The original reel is unavailable. Choose another reel.");
  const { count, error: frameError } = await db.from("frames").select("id", { count: "exact", head: true }).eq("project_id", projectId);
  if (frameError || !count) throw new Error("This reel has no editable slides. Choose another reel.");
  const now = new Date().toISOString();
  const { error: endError } = await db.from("support_sessions").update({ ended_at: now }).eq("workspace_id", project.workspace_id).eq("admin_user_id", admin).is("ended_at", null);
  if (endError) throw new Error("Couldn't enable staff editing. Try again.");
  const until = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const { error: sessionError } = await db.from("support_sessions").insert({ admin_user_id: admin, workspace_id: project.workspace_id, reason: `Edit invitation reel for ${invitation.brand}`.slice(0, 300), expires_at: until });
  if (sessionError) throw new Error("Couldn't enable staff editing. Try again.");
  const { error: linkError } = await db.from("brand_outreach").update({ preview_project_id: projectId }).eq("id", id);
  if (linkError) throw new Error("Couldn't save the original reel link. Try again.");
  await db.from("admin_audit_log").insert({ admin_user_id: admin, action: "marketing_outreach_reel_edit", workspace_id: project.workspace_id, target: id, reason: projectId });
  return { projectId };
}

export function checkedPreviewBytes(media: PreviewMedia) {
  const bytes = Uint8Array.from(atob(media.data), (c) => c.charCodeAt(0));
  if (!bytes.length || bytes.length > PREVIEW_MAX_BYTES) throw new Error("Choose an exported file up to 5 MB.");
  const header = String.fromCharCode(...bytes.slice(0, 12));
  const valid = media.type === "image/gif" ? /^GIF8[79]a/.test(header)
    : media.type === "video/mp4" ? header.slice(4, 8) === "ftyp"
    : media.type === "image/png" ? bytes[0] === 137 && header.slice(1, 4) === "PNG"
    : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (!valid) throw new Error("Choose a valid exported GIF, MP4, PNG or JPEG.");
  return bytes;
}

export async function replaceOutreachPreview(db: any, admin: string, id: string, expectedPath: string, media: PreviewMedia) {
  const bytes = checkedPreviewBytes(media);
  const { data: invitation, error } = await db.from("brand_outreach").select("preview_path,approved_at").eq("id", id).maybeSingle();
  if (error || !invitation) throw new Error("This invitation couldn't be found.");
  if (invitation.approved_at) throw new Error("This reel has already been approved. Use Directory review to replace its published video.");
  if (invitation.preview_path !== expectedPath) throw new Error("The invitation reel changed. Close and reopen this panel.");
  const path = `${id}/${crypto.randomUUID()}/${media.name}`;
  const store = db.storage.from("outreach-previews");
  const { error: uploadError } = await store.upload(path, bytes, { contentType: media.type, upsert: false });
  if (uploadError) throw new Error("Couldn't upload the updated reel. The current reel is unchanged.");
  const { data: saved, error: saveError } = await db.from("brand_outreach").update({ preview_path: path, updated_at: new Date().toISOString() }).eq("id", id).eq("preview_path", expectedPath).is("approved_at", null).select("id").maybeSingle();
  if (saveError || !saved) {
    await store.remove([path]);
    throw new Error("The invitation changed. The current reel is unchanged; reopen this panel.");
  }
  await db.from("admin_audit_log").insert({ admin_user_id: admin, action: "marketing_outreach_reel_replace", workspace_id: null, target: id, reason: path });
  return { ok: true as const };
}
