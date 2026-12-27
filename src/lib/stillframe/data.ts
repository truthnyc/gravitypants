import { mainPhoto } from "./main-photo";
import { normalizeBrief } from "./kit-brief";
import { setFrameText, stripHiddenPlaceholders, syncBaseText } from "./frame-text";
import type { Format } from "./types";
import { customFromOverrides } from "./format-settings";
import { applyKitStyleToDoc, cleanVoice } from "./kit-style";
import { getWorkspaceId } from "./workspace";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { uploadMedia, type UploadedPhoto } from "./media";
import { sourceFromTemplate as sharedSourceFromTemplate } from "./template-source";
import {
  DEFAULT_LOGO,
  
  PACE_SECONDS,
  type BrandKit,
  type NamedBrandKit,
  type Frame,
  type LogoSettings,
  type Project,
  type ProjectWithFrames,
} from "./types";

const PROJECT_COLUMNS = "*";

function normalizeProject(row: Record<string, unknown>): Project {
  return {
    ...(row as unknown as Project),
    logo: { ...DEFAULT_LOGO, ...((row["logo"] as object) ?? {}) },
    end_card: (row["end_card"] as Project["end_card"]) ?? {},
    formats: (row["formats"] as Project["formats"]) ?? [],
  };
}

function normalizeFrame(row: Record<string, unknown>): Frame {
  const variant = row["logo_variant"];
  return {
    ...(row as unknown as Frame),
    duration_sec: Number(row["duration_sec"] ?? 2.5),
    logo_variant: variant === "auto" || variant === "light" || variant === "dark" ? variant : null,
  };
}

/** Uploads files one by one, reporting a per-file progress bar. */
async function uploadAll(
  files: File[],
  onProgress?: (items: UploadProgress[]) => void,
): Promise<UploadedPhoto[]> {
  const state: UploadProgress[] = files.map((file) => ({ name: file.name, progress: 0 }));
  onProgress?.([...state]);

  const uploaded: UploadedPhoto[] = [];
  for (const [index, file] of files.entries()) {
    state[index] = { name: file.name, progress: 0.15 };
    onProgress?.([...state]);
    uploaded.push(await uploadMedia(file, "photo"));
    state[index] = { name: file.name, progress: 1 };
    onProgress?.([...state]);
  }
  return uploaded;
}

export const projectKeys = {
  all: ["projects"] as const,
  detail: (id: string) => ["projects", id] as const,
};

/** All ads in the workspace (newest first), with their frames, excluding trashed ones. */
export function useProjects() {
  return useQuery({
    queryKey: projectKeys.all,
    queryFn: async (): Promise<ProjectWithFrames[]> => {
      const { data, error } = await supabase
        .from("projects")
        .select(`${PROJECT_COLUMNS}, frames(*)`)
        .eq("workspace_id", getWorkspaceId())
        .is("deleted_at", null)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []).map((row) => ({
        ...normalizeProject(row as Record<string, unknown>),
        frames: (((row as Record<string, unknown>)["frames"] as Record<string, unknown>[]) ?? [])
          .map(normalizeFrame)
          .sort((a, b) => a.sort_order - b.sort_order),
      }));
    },
  });
}

export function useProject(id: string | undefined) {
  return useQuery({
    queryKey: projectKeys.detail(id ?? "none"),
    enabled: Boolean(id),
    queryFn: async (): Promise<ProjectWithFrames | null> => {
      const { data, error } = await supabase
        .from("projects")
        .select(`${PROJECT_COLUMNS}, frames(*)`)
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        ...normalizeProject(data as Record<string, unknown>),
        frames: (((data as Record<string, unknown>)["frames"] as Record<string, unknown>[]) ?? [])
          .map(normalizeFrame)
          .sort((a, b) => a.sort_order - b.sort_order),
      };
    },
  });
}

/** Autosave-friendly single frame update. */
export function useUpdateFrame() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      frameId,
      projectId,
      patch,
    }: {
      frameId: string;
      projectId: string;
      patch: Partial<Omit<Frame, "id" | "project_id">>;
    }) => {
      const { error } = await supabase.from("frames").update(patch).eq("id", frameId);
      if (error) throw error;
      return { frameId, projectId };
    },
    onSuccess: ({ projectId }) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Project> }) => {
      const { error } = await supabase.from("projects").update(patch).eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

export function framePayloadFromPhoto(photo: UploadedPhoto, index: number) {
  return {
    sort_order: index,
    duration_sec: 2.5,
    photo: {
      asset_id: photo.assetId,
      path: photo.path,
      url: photo.path,
      fit: "fill",
      focus: { x: 0.5, y: 0.5 },
      movement: "none",
      brightness: 0,
      background_color: null,
      background: "blur",
      name: photo.name ? photo.name.replace(/\.[a-z0-9]{2,5}$/i, "") : null,
    },
    transition_in: { type: index === 0 ? "cut" : "fade", speed: "smooth" },
    headline:
      index === 0
        ? {
            // Empty until typed; the editor shows the hint only as an empty-state placeholder.
            text: "",
            size_px: 108,
            color: "#FFFFFF",
            animation: "rise",
            position: "center",
            same_on_all: false,
          }
        : null,
    subline: null,
    logo_visible: true,
  };
}

export type UploadProgress = { name: string; progress: number };

/** Upload photos, then create an ad with one frame per photo in the dropped order. */
export function useCreateAdFromPhotos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      files,
      onProgress,
      format = "9:16",
      kitId,
    }: {
      files: File[];
      onProgress?: (items: UploadProgress[]) => void;
      format?: Format;
      /** undefined = the workspace default kit; null = no kit. */
      kitId?: string | null;
    }) => {
      const uploaded = await uploadAll(files, onProgress);
      const [settings, named] = await Promise.all([fetchBrandKit(), kitId === undefined ? fetchDefaultKit() : kitById(kitId)]);
      const kit = settings ? effectiveKit(settings, named) : null;

      const { data: project, error } = await supabase
        .from("projects")
        .insert({
          workspace_id: getWorkspaceId(),
          name: "Untitled reel",
          primary_format: format,
          formats: [format],
          pace: named?.style?.pace ?? "standard",
          logo: { ...logoFromBrandKit(kit), kit_stamp: named?.updated_at ?? null },
          end_card: kit?.end_card ?? {},
          brand_kit_id: named?.id ?? null,
        })
        .select("id")
        .single();
      if (error) throw error;

      const { error: framesError } = await supabase.from("frames").insert(
        uploaded.map((photo, i) => {
          const payload = framePayloadFromPhoto(photo, i);
          if (payload.headline && kit) {
            Object.assign(payload.headline, {
              font_family: kit.headline_font ?? undefined,
              color: kit.colors[0] ?? "#FFFFFF",
            });
            if (!kit.headline_font) delete (payload.headline as { font_family?: string }).font_family;
          }
          return { ...styleNewFrame(payload, named, format, i), project_id: project.id };
        }),
      );
      if (framesError) throw framesError;

      return project.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

/** Size history for the New reel screen's main-size preset. */
export function useReelSizeRows() {
  return useQuery({
    queryKey: ["reel-size-rows", getWorkspaceId()],
    queryFn: async () => {
      const { data, error } = await supabase.from("projects").select("brand_kit_id, primary_format, created_at, deleted_at")
        .eq("workspace_id", getWorkspaceId()).eq("is_template", false).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as import("./new-reel").ReelSizeRow[];
    },
  });
}

/** New template reels: the template's layout wins; the kit fills only what it leaves unset. */
export function styleNewSource(source: ProjectWithFrames, kit: NamedBrandKit | null | undefined): ProjectWithFrames {
  if (!kit?.style) return source;
  const doc = applyKitStyleToDoc({ project: source, frames: source.frames }, kit, "fill");
  return { ...doc.project, frames: doc.frames };
}

async function kitById(id: string | null | undefined): Promise<NamedBrandKit | null> {
  if (!id) return null;
  return (await fetchBrandKits().catch(() => [])).find((k) => k.id === id) ?? null;
}

async function insertCopy(source0: ProjectWithFrames, name: string, photos?: UploadedPhoto[], kit?: NamedBrandKit | null) {
  const source = kit ? styleNewSource(source0, kit) : source0;
  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      workspace_id: getWorkspaceId(),
      name,
      primary_format: source.primary_format,
      formats: source.formats,
      custom_formats: source.custom_formats ?? customFromOverrides(source, source.frames),
      pace: source.pace,
      logo: source.logo,
      end_card: source.end_card,
      brand_kit_id: source.brand_kit_id ?? null,
      template_id: source.template_id ?? null,
      thumbnail_url: photos ? null : source.thumbnail_url,
    })
    .select("id")
    .single();
  if (error) throw error;

  const frames = source.frames.map((frame, index) => {
    const replacement = photos?.[index];
    const sf = syncBaseText(frame, source.primary_format, source.formats);
    return {
      project_id: project.id,
      sort_order: index,
      duration_sec: frame.duration_sec,
      photo: replacement
        ? {
            ...frame.photo,
            asset_id: replacement.assetId,
            path: replacement.path,
            url: replacement.path,
            background_color: null,
          }
        : frame.photo,
      transition_in: frame.transition_in,
      headline: sf.headline,
      subline: sf.subline,
      logo_visible: frame.logo_visible,
      logo_variant: frame.logo_variant ?? null,
      format_overrides: replacement
        ? Object.fromEntries(Object.entries(sf.format_overrides ?? {}).map(([format, own]) => {
            const { asset_id: _id, path: _path, url: _url, name: _name, ...photo } = own.photo ?? {};
            return [format, { ...own, photo }];
          }))
        : sf.format_overrides ?? {},
    };
  });

  if (frames.length) {
    const { error: framesError } = await supabase.from("frames").insert(frames);
    if (framesError) throw framesError;
  }
  return project.id as string;
}

export function useDuplicateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (project: ProjectWithFrames) => insertCopy(project, `${project.name} — Copy`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

/** Keeps text, timing, transitions, logo and layout; swaps the photos in order. */
export function useDuplicateWithNewPhotos() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      project,
      files,
      onProgress,
    }: {
      project: ProjectWithFrames;
      files: File[];
      onProgress?: (items: UploadProgress[]) => void;
    }) => {
      const uploaded = await uploadAll(files, onProgress);
      return insertCopy(project, `${project.name} — Copy`, uploaded);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

export function useSetTrashed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, trashed }: { id: string; trashed: boolean }) => {
      const { error } = await supabase
        .from("projects")
        .update({ deleted_at: trashed ? new Date().toISOString() : null })
        .eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

export function totalSeconds(frames: Frame[]) {
  return frames.reduce((sum, frame) => sum + Number(frame.duration_sec ?? 0), 0);
}

export type EditorDoc = { project: Project; frames: Frame[] };

const PROJECT_SAVE_FIELDS = ["name", "formats", "primary_format", "custom_formats", "pace", "logo", "end_card", "brand_kit_id"] as const;

/** Persists the difference between two editor snapshots (project fields, changed/new frames, removed frames). */
export async function saveEditorDoc(prev: EditorDoc, next: EditorDoc) {
  const patch: Record<string, unknown> = {};
  for (const key of PROJECT_SAVE_FIELDS) {
    if (JSON.stringify(prev.project[key]) !== JSON.stringify(next.project[key])) patch[key] = next.project[key];
  }
  if (Object.keys(patch).length) {
    const { data: savedProject, error } = await supabase.from("projects").update(patch as never).eq("id", next.project.id).select("id");
    if (error) throw error;
    if (!savedProject?.length) throw new Error("Your changes could not be saved.");
  }

  const main = next.project.primary_format;
  const sizes = next.project.formats ?? [];
  const frameRow = (f0: Frame, sortOrder: number) => {
    const f = stripHiddenPlaceholders(syncBaseText(f0, main, sizes), main, sizes);
    return {
    id: f.id,
    project_id: next.project.id,
    sort_order: sortOrder,
    duration_sec: f.duration_sec,
    photo: f.photo,
    transition_in: f.transition_in,
    headline: f.headline,
    subline: f.subline,
    logo_visible: f.logo_visible,
    logo_variant: f.logo_variant ?? null,
    format_overrides: f.format_overrides ?? {},
  }; };
  const before = new Map(prev.frames.map((f, i) => [f.id, JSON.stringify(frameRow(f, i))]));
  const rows = next.frames.map(frameRow).filter((f) => before.get(f.id) !== JSON.stringify(f));
  // Fail loudly when a write is refused, so "Saved" never shows for words that were not stored.
  const keep = new Set(next.frames.map((f) => f.id));
  const removed = prev.frames.filter((f) => !keep.has(f.id)).map((f) => f.id);

  if (removed.length) {
    const { error } = await supabase.from("frames").delete().in("id", removed);
    if (error) throw error;
  }
  if (rows.length) {
    const { data: savedRows, error } = await supabase.from("frames").upsert(rows as never).select("id");
    if (error) throw error;
    if ((savedRows?.length ?? 0) !== rows.length) throw new Error("Some changes could not be saved.");
  }
}

/* ---------------- Brand Kit */

export const brandKitKey = ["brand-kit", ] as const;

function normalizeBrandKit(row: Record<string, unknown>): BrandKit {
  return {
    ...(row as unknown as BrandKit),
    logos: (row["logos"] as BrandKit["logos"]) ?? [],
    colors: (row["colors"] as string[]) ?? [],
    default_logo_positions: (row["default_logo_positions"] as BrandKit["default_logo_positions"]) ?? {},
    end_card: (row["end_card"] as BrandKit["end_card"]) ?? {},
    custom_fonts: (row["custom_fonts"] as BrandKit["custom_fonts"]) ?? [],
    logo_size_pct: Number(row["logo_size_pct"] ?? 16),
  };
}

export async function fetchBrandKit(): Promise<BrandKit | null> {
  const { data, error } = await supabase.from("brand_kit").select("*").eq("workspace_id", getWorkspaceId()).maybeSingle();
  if (error) throw error;
  if (data) return normalizeBrandKit(data as Record<string, unknown>);
  const { data: created, error: e2 } = await supabase
    .from("brand_kit")
    .insert({ workspace_id: getWorkspaceId() })
    .select("*")
    .single();
  if (e2) throw e2;
  return normalizeBrandKit(created as Record<string, unknown>);
}

export function useBrandKit() {
  return useQuery({ queryKey: brandKitKey, queryFn: fetchBrandKit });
}

/** Optimistic Brand Kit update. */
export function useUpdateBrandKit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<BrandKit>) => {
      if (patch.brief !== undefined) patch = { ...patch, brief: normalizeBrief(patch.brief) };
      const { error } = await supabase
        .from("brand_kit")
        .update(patch as never)
        .eq("workspace_id", getWorkspaceId());
      if (error) throw error;
    },
    onMutate: (patch) => {
      queryClient.setQueryData<BrandKit | null>(brandKitKey, (k) => (k ? { ...k, ...patch } : k));
    },
    onError: () => queryClient.invalidateQueries({ queryKey: brandKitKey }),
  });
}

/** Logo settings a new ad starts with. Primary = for light photos (dark artwork), Reversed = for dark photos. */
export function logoFromBrandKit(kit: BrandKit | null | undefined, base: LogoSettings = DEFAULT_LOGO): LogoSettings {
  if (!kit) return base;
  const primary = kit.logos.find((l) => l.role === "primary") ?? kit.logos[0];
  const reversed = kit.logos.find((l) => l.role === "reversed");
  return {
    ...base,
    path: primary?.path ?? reversed?.path ?? null,
    dark_path: primary?.path ?? null,
    light_path: reversed?.path ?? null,
    size_pct: kit.logo_size_pct ?? base.size_pct,
    positions: { ...base.positions, ...kit.default_logo_positions },
  };
}

export const paceSeconds = PACE_SECONDS;

/* ---------------- Named brand kits (shareable) */

export const brandKitsKey = ["brand-kits"] as const;

export async function fetchBrandKits(): Promise<NamedBrandKit[]> {
  const ws = getWorkspaceId();
  // Kits are shared across every workspace the same owner has.
  const { data: ids } = await supabase.rpc("kit_workspaces" as never, { _ws: ws } as never);
  const list = ((ids as unknown as string[] | null) ?? []).length ? (ids as unknown as string[]) : [ws];
  const { data, error } = await supabase
    .from("brand_kits")
    .select("*")
    .in("workspace_id", list)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    ...(r as unknown as NamedBrandKit),
    is_default: r.workspace_id === ws && r.is_default,
    colors: (r.colors as string[]) ?? [],
  }));
}

async function fetchDefaultKit(): Promise<NamedBrandKit | null> {
  const kits = await fetchBrandKits().catch(() => []);
  return kits.find((k) => k.is_default) ?? null;
}

export function useBrandKits() {
  return useQuery({ queryKey: [...brandKitsKey, getWorkspaceId()], queryFn: fetchBrandKits });
}

export type KitDraft = Pick<NamedBrandKit, "name" | "logo_url" | "logo_dark_url" | "colors" | "headline_font" | "subline_font"> & Partial<Pick<NamedBrandKit, "style" | "voice" | "brief">>;

export function useSaveBrandKit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, draft: raw }: { id?: string | undefined; draft: KitDraft }) => {
      // Only write style/voice when the caller provides them, so other saves never wipe them.
      const { style, voice, brief, ...rest } = raw;
      const draft = { ...rest, ...(brief !== undefined ? { brief: normalizeBrief(brief) } : {}), ...(style !== undefined ? { style } : {}), ...(voice !== undefined ? { voice: cleanVoice(voice) } : {}) } as never;
      if (id) {
        const { error } = await supabase.from("brand_kits").update(draft).eq("id", id);
        if (error) throw error;
        return id;
      }
      const ws = getWorkspaceId();
      const existing = await fetchBrandKits();
      const { data, error } = await supabase
        .from("brand_kits")
        .insert({ ...(draft as object), workspace_id: ws, is_default: existing.length === 0 } as never)
        .select("id")
        .single();
      if (error) throw error.message.includes("Brand kit limit") ? new Error("Your plan's brand kits are all in use. Upgrade to add another.") : error;
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: brandKitsKey }),
  });
}

export function useDeleteBrandKit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("brand_kits").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: brandKitsKey }),
  });
}

export function useSetDefaultKit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | null) => {
      const { error } = await supabase.rpc("set_default_brand_kit", { _ws: getWorkspaceId(), _kit: id as string });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: brandKitsKey }),
  });
}

/** Whether this workspace may edit brand kits at all; how many it may create comes from the plan file (namedKits). */
export function useKitsEnabled() {
  return useQuery({
    queryKey: ["brand-kits-enabled", getWorkspaceId()],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("brand_kits_enabled", { _ws: getWorkspaceId() });
      if (error) return false;
      return Boolean(data);
    },
  });
}

/** Owners and admins may change kits; editors can only use them. */
/** The signed-in user's id (for "made by me" checks). */
export function useMyUserId() {
  return useQuery({ queryKey: ["my-user-id"], queryFn: async () => (await supabase.auth.getUser()).data.user?.id ?? null, staleTime: Infinity });
}

/** True for Gravity Pants staff, who maintain the ready-made templates everyone sees. */
export function useIsPlatformAdmin() {
  return useQuery({
    queryKey: ["is-platform-admin"],
    queryFn: async () => Boolean((await supabase.rpc("is_platform_admin")).data),
    staleTime: Infinity,
  });
}

export function useCanEditKits() {
  return useQuery({
    queryKey: ["workspace-role", getWorkspaceId()],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return false;
      const { data } = await supabase
        .from("workspace_members")
        .select("role")
        .eq("workspace_id", getWorkspaceId())
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (data) return data.role === "owner" || data.role === "admin";
      const { data: admin } = await supabase.rpc("is_platform_admin");
      return Boolean(admin);
    },
  });
}

/** Workspace ad settings (end card, logo size/placement) combined with the ad's chosen kit. */
export function effectiveKit(settings: BrandKit, named: NamedBrandKit | null | undefined): BrandKit {
  const logos: BrandKit["logos"] = [];
  if (named?.logo_url) logos.push({ id: "kit-logo", path: named.logo_url, name: "Logo", role: "primary" });
  if (named?.logo_dark_url) logos.push({ id: "kit-logo-dark", path: named.logo_dark_url, name: "Logo for dark photos", role: "reversed" });
  return {
    ...settings,
    logos,
    colors: named?.colors ?? [],
    headline_font: named?.headline_font ?? null,
    body_font: named?.subline_font ?? null,
  };
}

/* ---------------- Templates (no photos; private or shared with the team) */

export type TemplateFrame = Pick<Frame, "duration_sec" | "transition_in" | "headline" | "subline" | "logo_visible" | "logo_variant" | "format_overrides"> & {
  photo: Frame["photo"];
};
export type TemplateSettings = Pick<Project, "formats" | "primary_format" | "custom_formats" | "pace" | "logo" | "end_card"> & {
  brand_kit_id?: string | null;
  /** Starting title for ads made from this template; falls back to the template name. */
  ad_title?: string | null;
  frame_count: number;
  frames: TemplateFrame[];
};
export type TemplateSlide = {
  role: string;
  duration_sec: number;
  transition_in: "none" | "fade" | "slide" | "swipe-left" | "zoom" | "cut" | "dip-black";
  text_animation: "none" | "rise-up" | "fade-in" | "typewriter" | "zoom";
  photo_motion: "none" | "slow-zoom-in" | "pan";
  headline_placeholder: string;
  subline_placeholder: string;
};
export type Template = {
  id: string;
  slug?: string | null;
  description?: string | null;
  format?: "9:16" | "4:5" | "1:1" | "16:9" | null;
  is_reusable?: boolean;
  source?: "system" | "user" | "team";
  sort_order?: number;
  style?: Record<string, unknown>;
  slides?: TemplateSlide[];
  workspace_id: string | null;
  created_by: string | null;
  name: string;
  thumbnail_url: string | null;
  visibility: "private" | "team" | "global";
  settings: TemplateSettings;
  updated_at: string;
  status?: "draft" | "published" | "archived";
  featured?: boolean;
  audience?: string[];
  shopify_stores?: string[];
  new_until?: string | null;
  version?: number;
};

export const templatesKey = ["templates"] as const;

export function templateFromProject(p: ProjectWithFrames): TemplateSettings {
  return {
    formats: p.formats,
    primary_format: p.primary_format,
    ...(p.custom_formats ? { custom_formats: p.custom_formats } : {}),
    pace: p.pace,
    logo: p.logo,
    end_card: p.end_card,
    brand_kit_id: p.brand_kit_id ?? null,
    frame_count: p.frames.length,
    frames: p.frames.map((f) => ({
      duration_sec: f.duration_sec,
      transition_in: f.transition_in,
      headline: f.headline,
      subline: f.subline,
      logo_visible: f.logo_visible,
      logo_variant: f.logo_variant ?? null,
      format_overrides: Object.fromEntries(Object.entries(f.format_overrides ?? {}).map(([format, own]) => {
        const { asset_id: _id, path: _path, url: _url, name: _name, ...photo } = own.photo ?? {};
        return [format, { ...own, photo }];
      })),
      // Photo style only — the picture itself is never saved.
      photo: Object.fromEntries(
        ([
          "fit",
          "focus",
          "zoom",
          "scale",
          "offset_x",
          "offset_y",
          "movement",
          "movement_intensity",
          "zoom_start",
          "zoom_end",
          "pan_x",
          "pan_y",
          "brightness",
          "background_color",
        ] as const)
          .filter((k) => f.photo[k] !== undefined)
          .map((k) => [k, f.photo[k]]),
      ) as Frame["photo"],
    })),
  };
}

/** This workspace's templates plus the ready-made ones everyone can use. */
export function useTemplates() {
  return useQuery({
    queryKey: [...templatesKey, getWorkspaceId()],
    queryFn: async (): Promise<Template[]> => {
      const ws = getWorkspaceId();
      const { data, error } = await supabase
        .from("templates")
        .select("*")
        .or(`workspace_id.eq.${ws},visibility.eq.global,source.eq.system`)
        .order("sort_order", { ascending: true })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      // Staff can read drafts; customers' pickers only ever list published ready-made ones. Featured first.
      const list = ((data ?? []) as unknown as Template[]).filter((t) => t.source !== "system" || ((t.status ?? "published") === "published" && !t.shopify_stores?.length));
      return [...list.filter((t) => t.featured), ...list.filter((t) => !t.featured)];
    },
  });
}

export function useSaveTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ project, name, visibility }: { project: ProjectWithFrames; name: string; visibility: Template["visibility"] }) => {
      const { error } = await supabase.from("templates").insert({
        workspace_id: getWorkspaceId(),
        name,
        visibility,
        source: visibility === "team" ? "team" : "user",
        format: project.primary_format,
        thumbnail_url: (project.frames[0] ? mainPhoto(project.frames[0], project.primary_format).path : null) ?? project.thumbnail_url ?? null,
        settings: templateFromProject(project) as never,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: templatesKey }),
  });
}

export function useUpdateTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pick<Template, "name" | "visibility">> }) => {
      const { data, error } = await supabase.from("templates").update(patch).eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only the person who made this template, or an owner or admin, can change it.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: templatesKey }),
  });
}

export function useDeleteTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from("templates").delete().eq("id", id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only the person who made this template, or an owner or admin, can delete it.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: templatesKey }),
  });
}

/** Builds a photo-less source ad from a template, stretched or trimmed to the photo count. */
function sourceFromTemplate(t: Template, count: number): ProjectWithFrames {
  const fallback = framePayloadFromPhoto({ assetId: "", path: "", url: null, width: 0, height: 0, name: "" }, 0) as unknown as TemplateFrame;
  return sharedSourceFromTemplate(t, count, getWorkspaceId(), fallback);
}

/** New ad from photos + a template — same path as Duplicate with New Photos. */
export function useCreateAdFromTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ template, files, onProgress }: { template: Template; files: File[]; onProgress?: (items: UploadProgress[]) => void }) => {
      const uploaded = await uploadAll(files, onProgress);
      const source = sourceFromTemplate(template, uploaded.length);
      return insertCopy(source, "Untitled ad", uploaded, await kitById(source.brand_kit_id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

/** New ad from the Format step, before any photos: chosen main size, optional template styles and brand kit. */
export function useCreateAdFromFormat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ format, template, kitId }: { format: Format; template: Template | null; kitId: string | null }) => {
      if (template) {
        const source = sourceFromTemplate(template, Math.max(1, template.settings.frames.length));
        source.primary_format = format;
        source.formats = [format];
        source.brand_kit_id = kitId;
        source.logo = { ...source.logo, kit_stamp: null };
        return insertCopy(source, source.name, undefined, await kitById(kitId));
      }
      const [settings, kits] = await Promise.all([fetchBrandKit(), fetchBrandKits()]);
      const named = kits.find((k) => k.id === kitId) ?? null;
      const kit = settings ? effectiveKit(settings, named) : null;
      const { data, error } = await supabase
        .from("projects")
        .insert({
          workspace_id: getWorkspaceId(),
          name: "Untitled reel",
          primary_format: format,
          formats: [format],
          pace: named?.style?.pace ?? "standard",
          logo: { ...logoFromBrandKit(kit), kit_stamp: null },
          end_card: kit?.end_card ?? {},
          brand_kit_id: named?.id ?? null,
        })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

/** Workspace name and what its plan allows for templates. */
export function useTemplateAccess() {
  return useQuery({
    queryKey: ["template-access", getWorkspaceId()],
    queryFn: async () => {
      const ws = getWorkspaceId();
      const [{ data: w }, { data: paid }, { data: team }, { data: auth }] = await Promise.all([
        supabase.from("workspaces").select("name").eq("id", ws).maybeSingle(),
        supabase.rpc("brand_kits_enabled", { _ws: ws }),
        supabase.rpc("workspace_is_team", { _ws: ws }),
        supabase.auth.getUser(),
      ]);
      const { count } = await supabase.from("workspace_members").select("user_id", { count: "exact", head: true }).eq("workspace_id", ws);
      return {
        name: (w?.name as string) ?? "your brand",
        paid: Boolean(paid),
        team: Boolean(team),
        isTeamWorkspace: Boolean(team) || (count ?? 1) > 1,
        userId: auth.user?.id ?? null,
      };
    },
  });
}

export type CustomSlide = { photo: UploadedPhoto | null; headline: string; subline: string };

/** Typed slide words written through the shared writer, so the main size, base and shared sizes agree. */
function wordsOnFrame(frame: Frame, main: Format, s: CustomSlide): Frame {
  const withHead = setFrameText(frame, main, main, "headline", s.headline.trim());
  return setFrameText(withHead, main, main, "subline", s.subline.trim());
}

/** New ad from a customized template: one frame per slide, typed text only (never placeholders). */
export function useCreateAdFromCustomization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ template, format, slides }: { template: Template; format: Format; slides: CustomSlide[] }) => {
      const source = sourceFromTemplate(template, slides.length);
      source.primary_format = format;
      source.formats = Array.from(new Set([format, ...source.formats]));
      source.frames = source.frames.map((f, i) => {
        const s = slides[i]!;
        const style = template.settings.frames[Math.min(i, template.settings.frames.length - 1)];
        const next = {
          ...f,
          headline: s.headline.trim() ? { ...(style?.headline ?? f.headline ?? {}) } : (f.headline ?? null),
          subline: s.subline.trim() ? { ...(style?.subline ?? f.subline ?? {}) } : (f.subline ?? null),
        };
        return wordsOnFrame(next, format, s);
      });
      const photos = slides.map((s) => s.photo) as UploadedPhoto[];
      return insertCopy(source, source.name, photos, await kitById(source.brand_kit_id));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

/** New ad from a "Create from a product link" draft: the draft's template, the chosen brand kit, saved product photos and AI text. */
export function useCreateAdFromDraft() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ template, format, kitId, name, slides }: { template: Template; format: Format; kitId: string | null; name: string; slides: CustomSlide[] }) => {
      const source = sourceFromTemplate(template, slides.length);
      source.primary_format = format;
      source.formats = Array.from(new Set([format, ...source.formats]));
      source.brand_kit_id = kitId;
      source.logo = { ...source.logo, kit_stamp: null };
      source.frames = source.frames.map((f, i) => {
        const s = slides[i]!;
        const style = template.settings.frames[Math.min(i, template.settings.frames.length - 1)];
        const next = {
          ...f,
          headline: s.headline.trim() ? { ...(style?.headline ?? f.headline ?? {}) } : (f.headline ?? null),
          subline: s.subline.trim() ? { ...(style?.subline ?? f.subline ?? {}) } : (f.subline ?? null),
        };
        return wordsOnFrame(next, format, s);
      });
      return insertCopy(source, name.slice(0, 80) || source.name, slides.map((s) => s.photo) as UploadedPhoto[], await kitById(kitId));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectKeys.all }),
  });
}

/** Name of the template an ad was made from, for the step pages' reel card. */
export function useTemplateName(id: string | null | undefined) {
  return useQuery({
    queryKey: ["template-name", id],
    enabled: !!id,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("templates").select("name").eq("id", id!).maybeSingle();
      return (data?.name as string | undefined) ?? null;
    },
  }).data ?? null;
}

/** Styles one new frame row from the kit (photos path). */
export function styleNewFrame<T extends object>(payload: T, kit: NamedBrandKit | null | undefined, format: Format, index: number): T {
  if (!kit?.style) return payload;
  const frame = { ...(payload as unknown as Frame), id: "new", project_id: "new" };
  const doc = applyKitStyleToDoc({ project: { primary_format: format, formats: [format], pace: "standard" } as Project, frames: [frame] }, kit);
  const out = doc.frames[0]!;
  const { id: _i, project_id: _p, ...rest } = out;
  const t = kit.style.transition;
  return { ...payload, ...rest, ...(index > 0 && t ? { transition_in: { ...frame.transition_in, type: t } } : {}) } as T;
}
