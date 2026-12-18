import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PLAN_LIMITS } from "./plans-config";
import { DIFFERENCE_MAX, MUST_SAY_MAX } from "./url-reel";

const LIMIT_REACHED = (a: { lifetime?: boolean; limit?: number }) =>
  a.lifetime
    ? `The Free plan includes ${a.limit ?? PLAN_LIMITS.free.linkDrafts} product-link draft. Pick a plan to create more from a link.`
    : `You've used this month's ${a.limit ?? ""} product-link drafts. They reset with your plan, or Team has no limit.`;

/**
 * Same membership and allowance check for every step. Limits come from the plan (public.plan_limits);
 * `claim` counts one draft, atomically, so the browser can never exceed the allowance.
 */
async function gate(supabase: any, ws: string, claim: boolean) {
  const { data: member } = await supabase.rpc("is_workspace_member", { _ws: ws });
  if (!member) return { blocked: { ok: false as const, error: "You can't add ads to this workspace." }, id: null };
  const { data: a, error } = await supabase.rpc(claim ? "claim_link_draft" : "link_draft_status", { _ws: ws });
  if (error || !a) return { blocked: { ok: false as const, error: "We couldn't check your plan. Try again." }, id: null };
  if (!a.allowed) return { blocked: { ok: false as const, locked: true as const, error: LIMIT_REACHED(a) }, id: null };
  return { blocked: null, id: (a.id as string | null) ?? null };
}

/** A draft that failed to generate is not counted against the allowance. */
async function release(id: string | null) {
  if (!id) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as any).from("link_draft_usage").delete().eq("id", id);
  } catch (e) {
    console.error("Couldn't release a product-link draft", e);
  }
}

const FORMAT = z.enum(["9:16", "4:5", "1:1", "5:4", "16:9"]);

/** Step 1: read the page and return what was understood (product, photos, brief). */
export const readProductForDrafts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ workspaceId: z.string().uuid(), url: z.string().trim().url().max(2000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { blocked } = await gate(context.supabase, data.workspaceId, false);
    if (blocked) return blocked;
    const m = await import("./url-reel.server");
    return m.readProductForDrafts(context.supabase as never, data);
  });

/** Step 2: write three drafts from that read plus the person's edits (null = "Looks right, skip"). */
export const writeDraftsFromBrief = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    workspaceId: z.string().uuid(), format: FORMAT, token: z.string().min(10).max(200_000),
    edits: z.object({
      keepFacts: z.array(z.number().int().min(0).max(50)).max(50),
      keepPhotos: z.array(z.string().uuid()).min(1).max(12),
      difference: z.string().max(DIFFERENCE_MAX).nullable(),
      mustSay: z.string().max(MUST_SAY_MAX).nullable(),
    }).nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { blocked, id } = await gate(context.supabase, data.workspaceId, true);
    if (blocked) return blocked;
    const m = await import("./url-reel.server");
    try {
      const result = await m.writeDraftsFromBrief(context.supabase as never, data);
      if (!result.ok) await release(id);
      return result;
    } catch (e) {
      await release(id);
      throw e;
    }
  });

/** Signed-in, within the plan's allowance: read a product page and return three ready-to-use reel drafts. */
export const draftFromProductUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    workspaceId: z.string().uuid(),
    url: z.string().trim().url().max(2000),
    format: z.enum(["9:16", "4:5", "1:1", "5:4", "16:9"]),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { blocked, id } = await gate(context.supabase, data.workspaceId, true);
    if (blocked) return blocked;
    const { draftReelsFromUrl } = await import("./url-reel.server");
    try {
      const result = await draftReelsFromUrl(context.supabase as never, data);
      if (!result.ok) await release(id);
      return result;
    } catch (e) {
      await release(id);
      throw e;
    }
  });
