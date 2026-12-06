import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getDirectoryPublic } from "@/lib/directory/settings.functions";
import { searchDirectory, type FacetedReel } from "@/lib/directory/directory.functions";
import {
  AIMANTE_NEWSLETTER_SETTINGS_KEY,
  aimanteNewsletterSchema,
  mergeAimanteNewsletter,
  selectAimanteNewsletterReel,
  type AimanteNewsletterContent,
} from "./aimante-newsletter";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type AimanteNewsletterReel = {
  id: string;
  kind: "directory" | "site";
  brandName: string;
  title: string;
  video: string;
  poster: string | null;
  format: string;
};

function publicReel(reel: FacetedReel): AimanteNewsletterReel | null {
  const video = reel.video_url ?? reel.preview_url;
  if (!video) return null;
  return {
    id: reel.id,
    kind: reel.kind,
    brandName: reel.brand_name,
    title: reel.title,
    video,
    poster: reel.poster,
    format: reel.formats[0] ?? "9x16",
  };
}

async function readContent(db: any): Promise<AimanteNewsletterContent> {
  const { data } = await db
    .from("site_settings")
    .select("value")
    .eq("key", AIMANTE_NEWSLETTER_SETTINGS_KEY)
    .maybeSingle();
  return mergeAimanteNewsletter(data?.value);
}

async function reelLibrary(): Promise<FacetedReel[]> {
  return (await searchDirectory({ data: { pageSize: 240 } })).reels;
}

async function resolveReel(
  content: AimanteNewsletterContent,
): Promise<AimanteNewsletterReel | null> {
  const [{ featured }, library] = await Promise.all([
    getDirectoryPublic(),
    content.reelId ? reelLibrary() : Promise.resolve([]),
  ]);
  const chosen = selectAimanteNewsletterReel(featured, library, content);
  return chosen ? publicReel(chosen) : null;
}

/** Public copy for the footer and, when enabled, the signed reel used by the popup. */
export const getAimanteNewsletterPopup = createServerFn({ method: "GET" }).handler(async () => {
  const { publicClient } = await import("./reels.server");
  const content = await readContent(publicClient());
  const configured = Boolean(
    process.env["CAMPAIGN_MONITOR_API_KEY"] && process.env["CAMPAIGN_MONITOR_AIMANTE_LIST_ID"],
  );
  const available = configured && content.enabled;
  return {
    content: { ...content, enabled: available },
    reel: available ? await resolveReel(content).catch(() => null) : null,
    configured,
  };
});

async function adminDb(ctx: { supabase: any }) {
  const { data, error } = await ctx.supabase.rpc("is_platform_admin");
  if (error || data !== true) throw new Response("Not found", { status: 404 });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export const getAimanteNewsletterAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const content = await readContent(db);
    const [reel, library] = await Promise.all([resolveReel(content), reelLibrary()]);
    return {
      content,
      reel,
      configured: Boolean(
        process.env["CAMPAIGN_MONITOR_API_KEY"] && process.env["CAMPAIGN_MONITOR_AIMANTE_LIST_ID"],
      ),
      reels: library.map((reel) => ({
        id: reel.id,
        kind: reel.kind,
        brandName: reel.brand_name,
        title: reel.title,
        format: reel.formats[0] ?? "9x16",
      })),
    };
  });

export const saveAimanteNewsletterPopup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value: unknown) =>
    z.object({ value: aimanteNewsletterSchema.nullable() }).parse(value),
  )
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    if (
      data.value?.enabled &&
      (!process.env["CAMPAIGN_MONITOR_API_KEY"] || !process.env["CAMPAIGN_MONITOR_AIMANTE_LIST_ID"])
    ) {
      throw new Error("Connect the separate Aimanté subscriber list before turning on the popup.");
    }
    if (data.value?.reelId && data.value.reelKind) {
      const library = await reelLibrary();
      if (
        !library.some(
          (reel) => reel.id === data.value?.reelId && reel.kind === data.value?.reelKind,
        )
      ) {
        throw new Error("Choose a reel that is currently public.");
      }
    }
    const { error } = data.value
      ? await db.from("site_settings").upsert({
          key: AIMANTE_NEWSLETTER_SETTINGS_KEY,
          value: data.value,
          updated_at: new Date().toISOString(),
          updated_by: context.userId,
        })
      : await db.from("site_settings").delete().eq("key", AIMANTE_NEWSLETTER_SETTINGS_KEY);
    if (error) throw new Error(error.message);
    await db.from("admin_audit_log").insert({
      admin_user_id: context.userId,
      action: data.value ? "aimante_newsletter_popup.update" : "aimante_newsletter_popup.reset",
      workspace_id: null,
      target: AIMANTE_NEWSLETTER_SETTINGS_KEY,
    });
    return { ok: true };
  });
