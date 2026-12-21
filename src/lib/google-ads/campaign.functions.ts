import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ownerOnly, ADMIN_ONLY } from "@/lib/meta/permissions";
import { AD_LIMITS, adFormSchema, budgetOperations, campaignName, clip, demandGenOperations, pauseOperations, pickAdVideos, toMicros, turnOnOperations } from "./campaign";
import { roleIn } from "./role.server";

const ws = z.object({ workspaceId: z.string().uuid() });
const reel = ws.extend({ id: z.string().uuid() });
const one = ws.extend({ campaignId: z.string().uuid() });
const AD_COLS = "id, project_id, name, status, daily_budget_micros, currency, headline, final_url, country, created_at, turned_on_at" as const;
type Fail = { ok: false; error: string; details?: string | null };

const text = (v: unknown) => (v && typeof v === "object" && typeof (v as { text?: unknown }).text === "string" ? (v as { text: string }).text : "");

/** What the ad form starts with, read as the signed-in person: the reel's own words, its brand kit and the brand's website. */
export const getGoogleAdDefaults = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reel.parse(d))
  .handler(async ({ data, context }) => {
    const { canManage } = await roleIn(context.supabase, data.workspaceId, context.userId);
    if (!canManage) throw new Error(ADMIN_ONLY);
    const sb = context.supabase;
    const { data: project } = await sb.from("projects").select("id, name, brand_kit_id").eq("id", data.id).eq("workspace_id", data.workspaceId).maybeSingle();
    if (!project) throw new Error("That reel couldn't be found.");
    // Brand kits belong to paid plans; without one the workspace name is used and no logo is offered.
    const { data: kitsOn } = await sb.rpc("brand_kits_enabled", { _ws: data.workspaceId });
    const [{ data: frames }, { data: brands }, { data: kits }, { data: w }, { data: assets }] = await Promise.all([
      sb.from("frames").select("headline, subline").eq("project_id", data.id).order("sort_order").limit(20),
      sb.from("directory_brands").select("website_url").eq("workspace_id", data.workspaceId).not("website_url", "is", null).limit(1),
      kitsOn === true ? sb.from("brand_kits").select("id, name, logo_url, is_default").eq("workspace_id", data.workspaceId).limit(50) : Promise.resolve({ data: [] as { id: string; name: string; logo_url: string | null; is_default: boolean }[] }),
      sb.from("workspaces").select("name").eq("id", data.workspaceId).maybeSingle(),
      sb.from("google_ads_assets").select("format, state, asset_resource").eq("workspace_id", data.workspaceId).eq("project_id", data.id).eq("state", "ready").limit(50),
    ]);
    const kit = (kits ?? []).find((k) => k.id === project.brand_kit_id) ?? (kits ?? []).find((k) => k.is_default) ?? null;
    const headline = (frames ?? []).map((f) => text(f.headline)).find(Boolean) ?? project.name ?? "";
    const description = (frames ?? []).map((f) => text(f.subline)).find(Boolean) ?? "";
    // Reels hold no product link of their own; the brand's website is the starting point and stays editable.
    const url = brands?.[0]?.website_url ?? "";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: conn } = await supabaseAdmin.from("google_ads_connections").select("currency, customer_name, customer_id").eq("workspace_id", data.workspaceId).maybeSingle();
    return {
      headline: clip(headline, AD_LIMITS.headline), description: clip(description, AD_LIMITS.description),
      businessName: clip(kit?.name && !/^default$/i.test(kit.name) ? kit.name : w?.name ?? "", AD_LIMITS.businessName),
      logoPath: kit?.logo_url ?? null, finalUrl: /^https:\/\//.test(url) ? url : "",
      currency: conn?.currency ?? "USD", account: conn?.customer_name ?? conn?.customer_id ?? null,
      videos: pickAdVideos(assets ?? []).map((v) => v.ratio),
    };
  });

/** This reel's ads with their saved totals. */
export const listReelGoogleAds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reel.parse(d))
  .handler(async ({ data, context }) => {
    const { isOwner, canManage } = await roleIn(context.supabase, data.workspaceId, context.userId);
    const { data: rows } = await context.supabase.from("google_ads_campaigns").select(AD_COLS).eq("workspace_id", data.workspaceId).eq("project_id", data.id).in("status", ["PAUSED", "ENABLED", "REMOVED"]).order("created_at", { ascending: false }).limit(50);
    return { isOwner, canManage, ads: (rows ?? []).map((r) => ({ id: r.id, name: r.name, status: r.status, budgetMicros: Number(r.daily_budget_micros), currency: r.currency, headline: r.headline, createdAt: r.created_at })) };
  });

/** Creates the budget, campaign, ad group and video ad in one request. Everything is created PAUSED; nothing can spend until the owner turns it on. */
export const createGoogleAd = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => reel.extend({ ad: adFormSchema, logoPng: z.string().min(100).max(1_500_000).regex(/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; id: string } | Fail> => {
    const { canManage } = await roleIn(context.supabase, data.workspaceId, context.userId);
    if (!canManage) return { ok: false, error: ADMIN_ONLY };
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(context.supabase, data.workspaceId);
    // Read as the signed-in person: confirms the reel belongs to their workspace.
    const { data: project } = await context.supabase.from("projects").select("id, name").eq("id", data.id).eq("workspace_id", data.workspaceId).maybeSingle();
    if (!project) return { ok: false, error: "That reel couldn't be found." };
    const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
    const { googleAdsAccess } = await import("./sync.server");
    const { loggedMutate } = await import("./campaign.server");
    let conn: Awaited<ReturnType<typeof googleAdsAccess>>;
    try { conn = await googleAdsAccess(admin, data.workspaceId); } catch { return { ok: false, error: "Connect Google Ads and choose an ad account on Channels first." }; }
    const { access } = conn;
    const { data: assets } = await admin.from("google_ads_assets").select("format, state, asset_resource").match({ workspace_id: data.workspaceId, project_id: data.id, customer_id: access.customerId }).eq("state", "ready").limit(50);
    const videos = pickAdVideos(assets ?? []);
    if (!videos.length) return { ok: false, error: "Send this reel's 9:16, 1:1 or 16:9 video to Google Ads first, and wait until it shows Ready." };
    const name = campaignName(project.name || "Reel", new Date().toISOString().slice(0, 16).replace("T", " "));
    const budgetMicros = toMicros(data.ad.dailyBudget);
    const currency = conn.currency ?? "USD";
    const { data: row, error } = await admin.from("google_ads_campaigns").insert({
      workspace_id: data.workspaceId, project_id: data.id, customer_id: access.customerId, name, status: "CREATING", daily_budget_micros: budgetMicros, currency,
      headline: data.ad.headline, description: data.ad.description, business_name: data.ad.businessName, final_url: data.ad.finalUrl, country: data.ad.country, language: data.ad.language, created_by: context.userId,
    }).select("id").single();
    if (error || !row) throw new Error("Couldn't start the ad. Try again.");
    const request = { name, daily_budget_micros: budgetMicros, currency, headline: data.ad.headline, description: data.ad.description, business_name: data.ad.businessName, final_url: data.ad.finalUrl, country: data.ad.country, language: data.ad.language, videos: videos.map((v) => v.ratio), status: "PAUSED" };
    const r = await loggedMutate(admin, access, { workspaceId: data.workspaceId, userId: context.userId, action: "create_paused_ad", campaignId: row.id, request,
      operations: demandGenOperations({ customerId: access.customerId, name, budgetMicros, ...data.ad, videoAssets: videos.map((v) => v.asset), logoPng: data.logoPng }) });
    if (!r.ok) {
      await admin.from("google_ads_campaigns").delete().eq("id", row.id);
      return { ok: false, error: r.error, details: r.details };
    }
    const pick = (k: string) => r.responses.map((x) => x[k]?.resourceName).find(Boolean) ?? null;
    const campaign = pick("campaignResult");
    await admin.from("google_ads_campaigns").update({ status: "PAUSED", campaign_resource: campaign, budget_resource: pick("campaignBudgetResult"), ad_group_resource: pick("adGroupResult"), ad_resource: pick("adGroupAdResult"), google_campaign_id: campaign?.split("/").pop() ?? null, updated_at: new Date().toISOString() }).eq("id", row.id);
    return { ok: true, id: row.id };
  });

type Change = "turn_on" | "pause" | "budget";
/** One owner- or admin-checked change to an ad we created. Budgets and turning on are the owner's alone. */
async function changeAd(context: { supabase: Parameters<typeof roleIn>[0]; userId: string }, data: { workspaceId: string; campaignId: string }, change: Change, budgetMicros?: number): Promise<{ ok: true } | Fail> {
  const { isOwner, canManage } = await roleIn(context.supabase, data.workspaceId, context.userId);
  if (change === "pause" ? !canManage : !isOwner) return { ok: false, error: change === "pause" ? ADMIN_ONLY : ownerOnly(change === "budget" ? "change an ad's budget" : "turn ads on") };
  const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
  await requireTeamChannels(context.supabase, data.workspaceId);
  const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
  const { data: c } = await admin.from("google_ads_campaigns").select("id, customer_id, status, daily_budget_micros, campaign_resource, budget_resource, ad_group_resource, ad_resource").eq("id", data.campaignId).eq("workspace_id", data.workspaceId).maybeSingle();
  if (!c || !c.campaign_resource || !c.budget_resource || !c.ad_group_resource || !c.ad_resource) return { ok: false, error: "That ad couldn't be found." };
  if (c.status === "REMOVED") return { ok: false, error: "This ad was removed in Google Ads." };
  // The owner confirms the budget on screen; a budget changed since then must be confirmed again.
  if (change === "turn_on" && budgetMicros !== Number(c.daily_budget_micros)) return { ok: false, error: "The daily budget changed. Check it and confirm again." };
  const { googleAdsAccess } = await import("./sync.server");
  const { loggedMutate } = await import("./campaign.server");
  let conn: Awaited<ReturnType<typeof googleAdsAccess>>;
  try { conn = await googleAdsAccess(admin, data.workspaceId); } catch { return { ok: false, error: "Reconnect Google Ads on Channels first." }; }
  if (conn.access.customerId !== c.customer_id) return { ok: false, error: "This ad belongs to a different ad account than the one chosen on Channels." };
  const operations = change === "turn_on" ? turnOnOperations({ campaign: c.campaign_resource, adGroup: c.ad_group_resource, ad: c.ad_resource })
    : change === "pause" ? pauseOperations({ campaign: c.campaign_resource }) : budgetOperations(c.budget_resource, budgetMicros ?? 0);
  const r = await loggedMutate(admin, conn.access, { workspaceId: data.workspaceId, userId: context.userId, action: change === "turn_on" ? "turn_on_ad" : change === "pause" ? "pause_ad" : "change_budget", campaignId: c.id,
    request: change === "budget" ? { daily_budget_micros: budgetMicros, previous_micros: Number(c.daily_budget_micros) } : { daily_budget_micros: Number(c.daily_budget_micros) }, operations });
  if (!r.ok) return { ok: false, error: r.error, details: r.details };
  const now = new Date().toISOString();
  await admin.from("google_ads_campaigns").update(change === "turn_on" ? { status: "ENABLED", turned_on_by: context.userId, turned_on_at: now, updated_at: now } : change === "pause" ? { status: "PAUSED", updated_at: now } : { daily_budget_micros: budgetMicros ?? 0, updated_at: now }).eq("id", c.id);
  return { ok: true };
}

const micros = z.number().int().positive().max(100_000_000_000);
export const turnOnGoogleAd = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => one.extend({ confirmedBudgetMicros: micros }).parse(d))
  .handler(({ data, context }) => changeAd(context, data, "turn_on", data.confirmedBudgetMicros));
export const pauseGoogleAd = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => one.parse(d))
  .handler(({ data, context }) => changeAd(context, data, "pause"));
export const setGoogleAdBudget = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => one.extend({ dailyBudget: z.number().positive().max(100_000) }).parse(d))
  .handler(({ data, context }) => changeAd(context, data, "budget", toMicros(data.dailyBudget)));
