import { mainPhoto } from "./main-photo";
import { normalizeBrief, type KitBrief } from "./kit-brief";
import { frameWords, type TextFrame } from "./frame-text";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { planTier } from "./plan";
import { DRAFT_REEL_FOR_CUSTOMERS, canUseDraftReel } from "./draft-reel-flag";
import { cleanVoice } from "./kit-style";
import { DRAFT_MAX_PHOTOS, type DraftVariant } from "./draft-reel";
import type { KitVoice } from "./types";

type Result = { locked: true } | { variants: DraftVariant[]; error?: string; resetsAt?: string };

/** Signed-in, paid plans: three AI drafts for the whole reel. Reel, photos and kit are read through RLS as the caller. */
export const draftReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), brand: z.string().trim().max(120), note: z.string().trim().max(200).optional() }).parse(d))
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: project } = await context.supabase.from("projects").select("id, workspace_id, brand_kit_id, primary_format").eq("id", data.projectId).maybeSingle();
    if (!project) throw new Error("Not authorized");
    const [{ data: billing }, { data: admin }] = await Promise.all([
      context.supabase.rpc("effective_billing", { _ws: project.workspace_id }),
      context.supabase.rpc("is_platform_admin"),
    ]);
    // Hidden from customers while the flag is off: refuse before any claim or AI call.
    if (!canUseDraftReel(admin === true, DRAFT_REEL_FOR_CUSTOMERS)) throw new Error("Not available");
    if (!admin && planTier(billing as never) == null) return { locked: true };
    // Commit the attempt before reading/signing photos or calling AI. Closing the
    // dialog discards the answer, never this claim. Concurrent requests share SQL's atomic cap.
    const { data: claim, error: claimError } = await context.supabase.rpc("claim_reel_draft", { _ws: project.workspace_id });
    if (claimError || !claim || typeof claim !== "object" || Array.isArray(claim)) {
      return { variants: [], error: "Couldn't check your drafting allowance. Please try again." };
    }
    if (claim['allowed'] !== true) {
      const resetsAt = typeof claim['resetsAt'] === "string" ? claim['resetsAt'] : "";
      const reset = new Date(resetsAt);
      const when = Number.isNaN(reset.getTime()) ? "at midnight UTC" : `on ${reset.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })} at 00:00 UTC`;
      return { variants: [], error: `Your workspace has used its 20 drafts today. Drafting is available again ${when}.`, ...(resetsAt ? { resetsAt } : {}) };
    }
    const { data: frames } = await context.supabase.from("frames").select("photo, headline, subline, format_overrides").eq("project_id", project.id).order("sort_order").limit(DRAFT_MAX_PHOTOS);
    // Read the photo each slide shows at the main size, not a stale base photo.
    const list = ((frames ?? []) as ({ photo: { path?: string | null } | null } & TextFrame)[]).map((f) => ({ ...f, photo: mainPhoto(f, project.primary_format) as { path?: string | null } }));
    if (!list.some((f) => f.photo?.path)) return { variants: [], error: "Add photos first, then draft the reel." };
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
    const photos = await Promise.all(list.map(async (f) => {
      const path = f.photo?.path;
      let url: string | null = null;
      if (path && !path.startsWith("brand-assets:")) {
        // Downscaled copy so the AI sees enough to read the photo without the full-size file.
        const { data: signed } = await context.supabase.storage.from("media").createSignedUrl(path, 600, { transform: { width: 512, height: 512, resize: "contain", quality: 70 } });
        url = signed?.signedUrl ?? null;
      }
      // The words the main size shows (shared resolver), never a stored placeholder.
      const words = frameWords(f, project.primary_format);
      return { url, headline: words.headline.trim().slice(0, 200), subline: words.subline.trim().slice(0, 200) };
    }));
    const { draftReelCopy, DraftError } = await import("./draft-reel.server");
    try {
      const variants = await draftReelCopy({ brand: data.brand, format: project.primary_format, photos, voice, brief, ...(data.note ? { note: data.note } : {}) });
      return variants.length ? { variants } : { variants, error: "No usable drafts this time. Please try again." };
    } catch (e) {
      return { variants: [], error: e instanceof DraftError ? e.message : "Couldn't draft this reel right now. Please try again." };
    }
  });
