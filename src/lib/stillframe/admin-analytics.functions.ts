import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function adminDb(ctx: { supabase: any }) {
  const { data, error } = await ctx.supabase.rpc("is_platform_admin");
  if (error || data !== true) throw new Response("Not found", { status: 404 });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

const range = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export const adminGoogleAdsReport = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => range.refine(value => {
    const from = new Date(`${value.from}T00:00:00Z`);
    const to = new Date(`${value.to}T00:00:00Z`);
    return Number.isFinite(from.getTime()) && Number.isFinite(to.getTime()) && from.toISOString().slice(0, 10) === value.from && to.toISOString().slice(0, 10) === value.to && to >= from && to.getTime() - from.getTime() <= 366 * 86400000;
  }, 'Choose a valid date range of up to one year.').parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { error } = await db.from('admin_audit_log').insert({ admin_user_id: context.userId, action: 'analytics.google_ads.read', target: 'google_ads', reason: `${data.from} through ${data.to}` });
    if (error) throw new Error('Could not record this report request.');
    const { googleAdsReport } = await import('./google-ads-report.server');
    return googleAdsReport(data.from, data.to);
  });

export const adminMetaAdsReport = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => range.refine(value => {
    const from = new Date(`${value.from}T00:00:00Z`);
    const to = new Date(`${value.to}T00:00:00Z`);
    return Number.isFinite(from.getTime()) && Number.isFinite(to.getTime()) && from.toISOString().slice(0, 10) === value.from && to.toISOString().slice(0, 10) === value.to && to >= from && to.getTime() - from.getTime() <= 366 * 86400000;
  }, 'Choose a valid date range of up to one year.').parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { error } = await db.from('admin_audit_log').insert({ admin_user_id: context.userId, action: 'analytics.meta_ads.read', target: 'meta_ads', reason: `${data.from} through ${data.to}` });
    if (error) throw new Error('Could not record this report request.');
    const { metaAdsReport } = await import('./meta-ads-report.server');
    return metaAdsReport(data.from, data.to);
  });

export const adminAnalytics = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => range.parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context as any);
    const { computeAnalytics } = await import("./analytics.server");
    const until = new Date(new Date(`${data.to}T00:00:00Z`).getTime() + 86400000).toISOString();
    return computeAnalytics(db, new Date(`${data.from}T00:00:00Z`).toISOString(), until);
  });

export const adminInvitationStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { summarizeInvitations } = await import("./invitation-stats");
    const rows: import("./invitation-stats").InvitationStatsRow[] = [];
    // Page the report so totals don't silently stop at the Data API's row limit.
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await db.from("brand_outreach")
        .select("id,brand,sent_at,sent_to,opened_at,open_count,clicked_at,click_count")
        .not("sent_at", "is", null).order("sent_at", { ascending: false }).order("id")
        .range(offset, offset + 499);
      if (error) throw new Error("Couldn't load invitation email statistics.");
      const page = (data ?? []) as import("./invitation-stats").InvitationStatsRow[];
      rows.push(...page);
      if (page.length < 500) break;
    }
    const { error } = await db.from("admin_audit_log").insert({ admin_user_id: context.userId,
      action: "analytics.invitations.read", target: "brand_outreach", reason: "All-time invitation opens and clicks" });
    if (error) throw new Error("Couldn't record this report request.");
    return { totals: summarizeInvitations(rows), rows: rows.slice(0, 200), checkedAt: new Date().toISOString() };
  });

export const adminSearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ siteUrl: z.string().max(300).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await adminDb(context as any);
    const { searchReport } = await import("./analytics.server");
    return searchReport(data.siteUrl);
  });

export const getReportPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await adminDb(context as any);
    const { data } = await (context.supabase as any).from("admin_report_prefs").select("weekly_email").eq("user_id", context.userId).maybeSingle();
    return { weeklyEmail: data?.weekly_email ?? true };
  });

export const setReportPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ weeklyEmail: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await adminDb(context as any);
    const { error } = await (context.supabase as any).from("admin_report_prefs")
      .upsert({ user_id: context.userId, weekly_email: data.weeklyEmail, updated_at: new Date().toISOString() });
    if (error) throw new Error("Couldn't save the setting.");
    return { ok: true };
  });

/** Visitors on the public sites in the last few minutes (staff only). */
export const adminLiveTraffic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ site: z.enum(["all", "aimante"]) }).parse(d ?? { site: "all" }))
  .handler(async ({ data: input, context }) => {
    const db = await adminDb(context as any);
    const { LIVE_WINDOW_MIN, summarizeLive, isAimante } = await import("./live-traffic");
    const now = Date.now();
    const { data } = await db.from("page_views").select("visitor_id, path, referrer, utm_source, device, created_at, country, city, host")
      .gte("created_at", new Date(now - LIVE_WINDOW_MIN * 60000).toISOString()).order("created_at", { ascending: false }).limit(5000);
    const rows = (data ?? []).filter((r: any) => input.site === "all" || isAimante(r));
    return { ...summarizeLive(rows, now), checkedAt: new Date(now).toISOString() };
  });
