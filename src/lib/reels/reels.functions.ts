// Reels library server functions: one summary-columns list query (keyset paged), collections, saved views and bulk edits.
// Every call runs as the signed-in person, so workspace RLS decides what they can read or change.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PAGE_SIZE, SORT_OPTIONS, afterCursor, decodeCursor, encodeCursor, filtersFrom, reelsSearchSchema } from "./query";

const ws = z.string().uuid();
const SUMMARY = "id,name,formats,exported_formats,primary_format,duration_sec,exported,on_aimante,channels,meta_status,views_7d,roas_28d,tags,archived_at,created_at,updated_at,thumb_path,thumbnail_url,preview_path";
const THUMB_TTL = 7 * 86_400;

export type ReelRow = {
  id: string; name: string; formats: string[]; durationSec: number; exported: boolean; onAimante: boolean;
  channels: string[]; metaStatus: string | null; views7d: number; roas28d: number | null; tags: string[];
  archived: boolean; createdAt: string; updatedAt: string; thumb: string | null; previewPath: string | null;
};

export const listReels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: ws, search: reelsSearchSchema.partial(), cursor: z.string().max(400).nullable(), pageSize: z.union([z.literal(20), z.literal(40)]).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const pageSize = data.pageSize ?? PAGE_SIZE;
    const s = reelsSearchSchema.parse(data.search);
    const f = filtersFrom(s);
    const column = (SORT_OPTIONS.find((o) => o.id === f.sort) ?? SORT_OPTIONS[0]).column;
    let ids: string[] | null = null;
    if (f.collection) {
      const { data: items } = await db.from("reel_collection_items").select("project_id").eq("collection_id", f.collection).eq("workspace_id", data.workspaceId).limit(5000);
      ids = (items ?? []).map((i) => i.project_id);
      if (!ids.length) return { rows: [] as ReelRow[], next: null as string | null, total: data.cursor ? null : 0 };
    }
    let q = db.from("projects").select(SUMMARY, data.cursor ? undefined : { count: "estimated" })
      .eq("workspace_id", data.workspaceId).is("deleted_at", null);
    q = f.archived ? q.not("archived_at", "is", null) : q.is("archived_at", null);
    if (f.q) q = q.ilike("search_text", `%${f.q.replace(/[%_,()]/g, " ")}%`);
    if (f.format.length) q = q.or(`formats.ov.{${f.format.map((x) => `"${x}"`).join(",")}},exported_formats.ov.{${f.format.map((x) => `"${x}"`).join(",")}}`);
    if (f.channel.length) q = q.overlaps("channels", f.channel);
    if (f.tags.length) q = q.contains("tags", f.tags);
    if (f.since) q = q.gte("created_at", f.since);
    if (f.until) q = q.lte("created_at", f.until);
    if (ids) q = q.in("id", ids);
    if (f.status.length) {
      const parts = f.status.map((x) => x === "draft" ? "exported.eq.false" : x === "exported" ? "exported.eq.true" : x === "aimante" ? "on_aimante.eq.true" : "meta_status.not.is.null");
      q = q.or(parts.join(","));
    }
    const cur = decodeCursor(data.cursor);
    if (cur) q = q.or(afterCursor(column, cur));
    const { data: rows, error, count } = await q.order(column, { ascending: false, nullsFirst: false }).order("id", { ascending: false }).limit(pageSize);
    if (error) { console.error("listReels", error.message); throw new Error("Your reels couldn't load. Try again."); }
    const list = (rows ?? []) as unknown as Record<string, unknown>[];
    // Batch-sign thumbnails: small WebP posters first, older ads fall back to their first photo.
    const own = list.map((r) => r["thumb_path"] as string | null).filter((p): p is string => !!p);
    const legacy = list.filter((r) => !r["thumb_path"] && typeof r["thumbnail_url"] === "string" && !(r["thumbnail_url"] as string).startsWith("http")).map((r) => r["thumbnail_url"] as string);
    const signed = new Map<string, string>();
    if (own.length) for (const x of (await db.storage.from("reel-thumbnails").createSignedUrls(own, THUMB_TTL)).data ?? []) if (x.path && x.signedUrl) signed.set(`t:${x.path}`, x.signedUrl);
    if (legacy.length) for (const x of (await db.storage.from("media").createSignedUrls(legacy, 3600)).data ?? []) if (x.path && x.signedUrl) signed.set(`m:${x.path}`, x.signedUrl);
    const out: ReelRow[] = list.map((r) => {
      const tp = r["thumb_path"] as string | null; const tu = r["thumbnail_url"] as string | null;
      return {
        id: r["id"] as string, name: (r["name"] as string) || "Untitled reel", formats: ((r["exported_formats"] as string[] | null)?.length ? (r["exported_formats"] as string[]) : (r["formats"] as string[]) ?? []),
        durationSec: Number(r["duration_sec"] ?? 0), exported: !!r["exported"], onAimante: !!r["on_aimante"],
        channels: (r["channels"] as string[]) ?? [], metaStatus: (r["meta_status"] as string | null) ?? null,
        views7d: Number(r["views_7d"] ?? 0), roas28d: r["roas_28d"] == null ? null : Number(r["roas_28d"]), tags: (r["tags"] as string[]) ?? [],
        archived: !!r["archived_at"], createdAt: r["created_at"] as string, updatedAt: r["updated_at"] as string,
        thumb: tp ? signed.get(`t:${tp}`) ?? null : tu ? (tu.startsWith("http") ? tu : signed.get(`m:${tu}`) ?? null) : null,
        previewPath: (r["preview_path"] as string | null) ?? null,
      };
    });
    const last = list[list.length - 1];
    const next = list.length === pageSize && last ? encodeCursor({ v: (last[column] as string | number | null) ?? null, id: last["id"] as string }) : null;
    return { rows: out, next, total: data.cursor ? null : count ?? null };
  });

export const listCollections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: ws }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const [{ data: cols }, { data: items }, { data: views }] = await Promise.all([
      db.from("reel_collections").select("id,name").eq("workspace_id", data.workspaceId).order("name"),
      db.from("reel_collection_items").select("collection_id").eq("workspace_id", data.workspaceId).limit(20000),
      db.from("reel_saved_views").select("id,name,params").eq("workspace_id", data.workspaceId).order("created_at"),
    ]);
    const counts = new Map<string, number>();
    for (const i of items ?? []) counts.set(i.collection_id, (counts.get(i.collection_id) ?? 0) + 1);
    return {
      collections: (cols ?? []).map((c) => ({ id: c.id, name: c.name, count: counts.get(c.id) ?? 0 })),
      views: (views ?? []).map((v) => ({ id: v.id, name: v.name, params: (v.params ?? {}) as Record<string, string> })),
    };
  });

const name = z.string().trim().min(1).max(80);
export const saveCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: ws, id: z.string().uuid().optional(), name: name.optional(), remove: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    if (data.id && data.remove) { const { error } = await db.from("reel_collections").delete().eq("id", data.id).eq("workspace_id", data.workspaceId); if (error) throw new Error("That collection couldn't be deleted."); return { id: data.id }; }
    if (!data.name) throw new Error("Give the collection a name.");
    if (data.id) { const { error } = await db.from("reel_collections").update({ name: data.name }).eq("id", data.id).eq("workspace_id", data.workspaceId); if (error) throw new Error("That collection couldn't be renamed."); return { id: data.id }; }
    const { data: row, error } = await db.from("reel_collections").insert({ workspace_id: data.workspaceId, name: data.name, created_by: context.userId }).select("id").single();
    if (error || !row) throw new Error("That collection couldn't be created.");
    return { id: row.id };
  });

export const saveView = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: ws, id: z.string().uuid().optional(), name: z.string().trim().min(1).max(60).optional(), params: z.record(z.string().max(400)).optional(), remove: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    if (data.id && data.remove) { await db.from("reel_saved_views").delete().eq("id", data.id).eq("workspace_id", data.workspaceId); return { ok: true }; }
    const { error } = await db.from("reel_saved_views").insert({ workspace_id: data.workspaceId, name: data.name ?? "Saved view", params: data.params ?? {}, created_by: context.userId });
    if (error) throw new Error("That view couldn't be saved.");
    return { ok: true };
  });

export const bulkReels = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    workspaceId: ws, ids: z.array(z.string().uuid()).min(1).max(200),
    action: z.enum(["archive", "unarchive", "collect", "uncollect", "tag"]),
    collectionId: z.string().uuid().optional(), tag: z.string().trim().min(1).max(40).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const scope = () => db.from("projects").select("id,tags").eq("workspace_id", data.workspaceId).in("id", data.ids);
    if (data.action === "archive" || data.action === "unarchive") {
      const { error } = await db.from("projects").update({ archived_at: data.action === "archive" ? new Date().toISOString() : null }).eq("workspace_id", data.workspaceId).in("id", data.ids);
      if (error) throw new Error("Those reels couldn't be updated. Try again.");
    } else if (data.action === "tag") {
      const tag = data.tag!.toLowerCase();
      const { data: rows } = await scope();
      for (const r of rows ?? []) if (!(r.tags ?? []).includes(tag)) await db.from("projects").update({ tags: [...(r.tags ?? []), tag] }).eq("id", r.id);
    } else {
      if (!data.collectionId) throw new Error("Choose a collection.");
      if (data.action === "collect") {
        const { error } = await db.from("reel_collection_items").upsert(data.ids.map((id) => ({ collection_id: data.collectionId!, project_id: id, workspace_id: data.workspaceId })), { ignoreDuplicates: true });
        if (error) throw new Error("Those reels couldn't be added to the collection.");
      } else await db.from("reel_collection_items").delete().eq("collection_id", data.collectionId).in("project_id", data.ids);
    }
    return { ok: true, count: data.ids.length };
  });

/** Newest saved MP4 for each selected reel (4:5 first), as short-lived download links. */
export const reelDownloads = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: ws, ids: z.array(z.string().uuid()).min(1).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const out: { id: string; url: string; name: string }[] = [];
    await Promise.all(data.ids.map(async (id) => {
      const root = `${data.workspaceId}/exports/${id}`;
      const { data: stamps } = await db.storage.from("media").list(root, { limit: 1, sortBy: { column: "name", order: "desc" } });
      const stamp = stamps?.[0]?.name; if (!stamp) return;
      const { data: files } = await db.storage.from("media").list(`${root}/${stamp}`);
      const mp4s = (files ?? []).map((f) => f.name).filter((n) => n.endsWith(".mp4"));
      const pick = mp4s.find((n) => /4x5|4-5|portrait/i.test(n)) ?? mp4s[0] ?? (files ?? [])[0]?.name;
      if (!pick) return;
      const { data: s } = await db.storage.from("media").createSignedUrl(`${root}/${stamp}/${pick}`, 300, { download: pick });
      if (s?.signedUrl) out.push({ id, url: s.signedUrl, name: pick });
    }));
    return out;
  });
