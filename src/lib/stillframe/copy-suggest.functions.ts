import { normalizeBrief, type KitBrief } from "./kit-brief";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { planTier } from "./plan";
import { cleanVoice } from "./kit-style";
import type { KitVoice } from "./types";

/** Signed-in: suggest three headline or subline options for one frame. Access is checked by reading the ad and photo through RLS. */
export const suggestFrameCopy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    projectId: z.string().uuid(),
    part: z.enum(["headline", "subline"]),
    brand: z.string().trim().max(120),
    format: z.string().trim().max(40),
    photoPath: z.string().trim().max(500).nullable(),
    headline: z.string().trim().max(300).optional(),
    current: z.string().trim().max(300).optional(),
    others: z.array(z.string().trim().max(300)).max(20).default([]),
    hint: z.string().trim().max(200).optional(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: project } = await context.supabase.from("projects").select("id, workspace_id, brand_kit_id").eq("id", data.projectId).maybeSingle();
    if (!project) throw new Error("Not authorized");
    // Free plan has no AI writing: check the paying plan on the server, never trust the browser.
    const [{ data: billing }, { data: admin }] = await Promise.all([
      context.supabase.rpc("effective_billing", { _ws: project.workspace_id }),
      context.supabase.rpc("is_platform_admin"),
    ]);
    if (!admin && planTier(billing as never) == null) return { options: [] as string[], locked: true as const };
    let imageUrl: string | null = null;
    if (data.photoPath && !data.photoPath.startsWith("brand-assets:")) {
      const { data: signed } = await context.supabase.storage.from("media").createSignedUrl(data.photoPath, 600);
      imageUrl = signed?.signedUrl ?? null;
    }
    // The kit's voice is read here from the reel's own linked kit (RLS as the caller), never taken from the browser.
    let voice: KitVoice | null = null;
    let brief: KitBrief | null = null;
    if (project.brand_kit_id) {
      const { data: kit } = await context.supabase.from("brand_kits").select("voice, brief").eq("id", project.brand_kit_id).maybeSingle();
      voice = cleanVoice((kit?.voice ?? null) as KitVoice | null);
      brief = normalizeBrief(kit?.brief);
    }
    if (!brief) {
      const { data: settings } = await context.supabase.from("brand_kit").select("brief").eq("workspace_id", project.workspace_id).maybeSingle();
      brief = normalizeBrief(settings?.brief);
    }
    const { writeCopy } = await import("./copy-suggest.server");
    try {
      return { options: await writeCopy({ ...data, imageUrl, voice, brief }) };
    } catch {
      return { options: [] as string[], error: "Couldn't write suggestions right now. Please try again." };
    }
  });
