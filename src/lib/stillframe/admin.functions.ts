import { blogActionSchema, blogDocSchema, blogSaveSchema, publicationDoc, reservedBlogSlug, type BlogDraft, type BlogListRow } from "@/lib/site/blog-admin";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deliverSupportReply, supportReplyInput, type ReplyDelivery } from "./support-reply";
import { marketingPeriod, outreachInput, socialProofBrands, outreachSettings, outreachDraftEdit, brandDescriptionEdit, followUpDue, followUpSubject, OUTREACH_SETTINGS_KEY, requireMarketingAdmin, OUTREACH_STATUSES, type OutreachStatus } from "./marketing";
import { deliverMarketingEmail, marketingRawEmail, marketingSendInput, marketingFollowUpInput, previewMedia, PREVIEW_MAX_BYTES } from "./marketing-send";
import { assertSendableHtml, prepareEmailHtml } from "./marketing-html";
import { campaignInput, campaignApprovalInput, campaignContentUrl, checkCampaignAudience, deliverCampaign, type CampaignReview } from "./marketing-campaign";
import { assertClientActionResult } from "./client-bulk";
import { adminTeamInviteInput, inviteErrorMessage } from "./team-invite";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Ctx = { supabase: any; userId: string };

async function adminDb(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("is_platform_admin");
  if (error || data !== true) throw new Response("Not found", { status: 404 });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function log(db: any, admin: string, action: string, ws: string | null, target?: string | null, reason?: string | null) {
  await db.from("admin_audit_log").insert({ admin_user_id: admin, action, workspace_id: ws, target: target ?? null, reason: reason ?? null });
}

async function allUsers(db: any) {
  const out: { id: string; email: string; created_at: string; last_sign_in_at: string | null }[] = [];
  for (let page = 1; page < 50; page++) {
    const { data } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    const users = data?.users ?? [];
    for (const u of users) out.push({ id: u.id, email: u.email ?? "", created_at: u.created_at, last_sign_in_at: u.last_sign_in_at ?? null });
    if (users.length < 1000) break;
  }
  return out;
}

const monthStart = () => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
};

async function clientRows(db: any) {
  const [users, { data: ws }, { data: bills }, { data: plans }, { data: usage }, { data: projects }, { data: storage }, { data: members }] =
    await Promise.all([
      allUsers(db),
      db.from("workspaces").select("id, name, owner_id, created_at, suspended_at"),
      db.from("workspace_billing").select("*"),
      db.from("plans").select("*"),
      db.from("export_usage").select("workspace_id, created_at").gte("created_at", monthStart()),
      db.from("projects").select("workspace_id, updated_at").is("deleted_at", null).eq("is_template", false),
      db.rpc("admin_storage_by_workspace"),
      db.from("workspace_members").select("workspace_id, user_id"),
    ]);
  const userById = new Map(users.map((u) => [u.id, u]));
  const billBy = new Map((bills ?? []).map((b: any) => [b.workspace_id, b]));
  return ((ws ?? []) as any[]).map((w) => {
    const b: any = billBy.get(w.id) ?? {};
    const owner = userById.get(w.owner_id);
    const mine = (projects ?? []).filter((p: any) => p.workspace_id === w.id);
    const lastSeen = [
      ...(members ?? []).filter((m: any) => m.workspace_id === w.id).map((m: any) => userById.get(m.user_id)?.last_sign_in_at),
      ...mine.map((p: any) => p.updated_at),
    ].filter(Boolean).sort().pop() ?? null;
    const comp = b.comp_plan && b.comp_until && new Date(b.comp_until) > new Date();
    const plan = comp ? b.comp_plan : b.plan ?? "none";
    const paying = !comp && plan !== "trial" && plan !== "none" && b.status !== "canceled";
    return {
      id: w.id as string,
      name: w.name as string,
      ownerEmail: owner?.email ?? "",
      plan: plan as string,
      comp: !!comp,
      compUntil: (b.comp_until ?? null) as string | null,
      status: (w.suspended_at ? "suspended" : b.status ?? "none") as string,
      suspended: !!w.suspended_at,
      trialEndsAt: (b.trial_ends_at ?? null) as string | null,
      renewsAt: (b.current_period_end ?? null) as string | null,
      cancelAtPeriodEnd: !!b.cancel_at_period_end,
      paying,
      priceCents: paying ? ((plans ?? []).find((p: any) => p.id === plan)?.amount_cents ?? 0) : 0,
      interval: (plans ?? []).find((p: any) => p.id === plan)?.interval ?? "month",
      exportsThisMonth: (usage ?? []).filter((u: any) => u.workspace_id === w.id).length,
      ads: mine.length,
      storageBytes: Number((storage ?? []).find((s: any) => s.workspace_id === w.id)?.bytes ?? 0),
      signedUp: (owner?.created_at ?? w.created_at) as string,
      lastActive: lastSeen as string | null,
      stripeCustomerId: (b.stripe_customer_id ?? null) as string | null,
      environment: (b.environment ?? "sandbox") as string,
    };
  });
}

export const adminMarketingSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => marketingPeriod.parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { marketingSnapshot } = await import("./marketing.server");
    await log(supabaseAdmin, context.userId, "marketing_view", null, `${data.days} days`);
    return marketingSnapshot(supabaseAdmin, data.days);
  });

export const adminDraftOutreach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => outreachInput.parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const settings = await outreachSettingsFrom(supabaseAdmin);
    if (!settings.senderName) throw new Error("Add your sender name first.");
    const { draftOutreach } = await import("./marketing.server");
    await log(supabaseAdmin, context.userId, "marketing_outreach_draft", null, data.brand);
    // Social proof: live Aimanté brands in the same category (public listings), never the recipient.
    let peers: string[] = [];
    if (data.category && data.recipientType !== "artist") {
      const { data: live } = await supabaseAdmin.from("directory_brands").select("name, website_url").eq("status", "live").eq("category", data.category).order("first_approved_at", { ascending: false, nullsFirst: false }).limit(10);
      peers = socialProofBrands(live ?? [], { brand: data.brand, website: data.website });
    }
    const draft = await draftOutreach(data, settings.senderName, peers);
    const { data: row, error } = await supabaseAdmin.from("brand_outreach").insert({ brand: data.brand, website: data.website, contact: data.contact, offer: data.offer, notes: data.notes, summary: draft.summary, angle: draft.angle, draft_subject: draft.subject, draft_email: draft.email, draft_dm: draft.dm, brand_description: draft.brand_description || null, created_by: context.userId }).select("id").single();
    if (error || !row) throw new Error("Couldn't save this invitation draft.");
    return { ...draft, outreachId: row.id as string };
  });

export const adminListOutreach = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { data, error } = await db.from("brand_outreach").select("id,brand,website,contact,offer,status,summary,angle,brand_slug,draft_subject,draft_email,draft_dm,created_at,updated_at,sent_at,sent_to,sent_cc,known_contact,sent_subject,follow_up_sent_at,gmail_thread_id,opened_at,open_count,clicked_at,click_count,replied_at,link_clicked_at,applied_at,preview_path,approved_at,invite_token,rights_confirmed_at").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error("Couldn't load invited brands.");
    // An approved invitation whose reel is public shows as On Aimanté, with the page's current address.
    try {
      const { inviteLivePages } = await import("@/lib/directory/invite-live.server");
      const { shouldMarkOnAimante } = await import("@/lib/directory/invite-state");
      const live = await inviteLivePages(db, data as any[]);
      for (const row of data as any[]) {
        const slug = live.get(row.id) ?? null;
        if (!slug) continue;
        const promote = shouldMarkOnAimante(row.status, slug);
        if (!promote && !(row.status === "onboarded" && row.brand_slug !== slug)) continue;
        const { error: e } = await db.from("brand_outreach").update({ status: "onboarded", brand_slug: slug, updated_at: new Date().toISOString() }).eq("id", row.id).eq("status", row.status);
        if (e) continue;
        row.status = "onboarded"; row.brand_slug = slug;
        if (promote) await log(db, context.userId, "marketing_outreach_status", null, row.id, "onboarded");
      }
    } catch { /* the list still loads with stored statuses */ }
    return data as { id: string; brand: string; website: string; contact: string; offer: string; status: OutreachStatus; summary: string; angle: string; brand_slug: string | null; draft_subject: string | null; draft_email: string | null; draft_dm: string | null; created_at: string; updated_at: string; sent_at: string | null; sent_to: string | null; sent_cc: string[]; known_contact: boolean; sent_subject: string | null; follow_up_sent_at: string | null; gmail_thread_id: string | null; opened_at: string | null; open_count: number; clicked_at: string | null; click_count: number; replied_at: string | null; link_clicked_at: string | null; applied_at: string | null; preview_path: string | null; approved_at: string | null; invite_token: string | null }[];
  });

export const adminGetOutreach = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { data: row } = await db.from("brand_outreach").select("id,brand,website,summary,angle,notes,status,brand_description").eq("id", data.id).maybeSingle();
    return (row ?? null) as { id: string; brand: string; website: string; summary: string; angle: string; notes: string; status: OutreachStatus; brand_description: string | null } | null;
  });

export const adminUpdateOutreach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(OUTREACH_STATUSES), brandSlug: z.string().regex(/^[a-z0-9-]{3,30}$/).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const patch: Record<string, unknown> = { status: data.status, updated_at: new Date().toISOString() };
    if (data.brandSlug) patch["brand_slug"] = data.brandSlug;
    const { error } = await db.from("brand_outreach").update(patch).eq("id", data.id);
    if (error) throw new Error("Couldn't update this brand.");
    await log(db, context.userId, "marketing_outreach_status", null, data.id, data.status);
    return { ok: true };
  });

/** Brand description shown on the brand's invite form; editable at any status. */
export const adminSaveBrandDescription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => brandDescriptionEdit.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { error } = await db.from("brand_outreach").update({ brand_description: data.description || null, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("Couldn't save the brand description.");
    await log(db, context.userId, "marketing_outreach_brand_description", null, data.id);
    return { ok: true };
  });

export const adminSaveOutreachDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => outreachDraftEdit.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { data: saved, error } = await db.from("brand_outreach").update({
      draft_subject: data.subject,
      draft_email: data.email,
      draft_dm: data.dm,
      updated_at: new Date().toISOString(),
    }).eq("id", data.id).eq("status", "drafted").is("sent_at", null).select("id");
    if (error) throw new Error("Couldn't save this invitation draft.");
    if (!saved?.length) throw new Error("Only drafted, unsent invitations can be edited.");
    await log(db, context.userId, "marketing_outreach_draft_edit", null, data.id);
    return { ok: true };
  });

/** Checks Gmail threads of sent invitations for a message from someone other than us; marks those rows Replied. */
export const adminSyncOutreachReplies = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context);
    const { data: rows } = await db.from("brand_outreach").select("id,status,gmail_thread_id").not("gmail_thread_id", "is", null).is("replied_at", null).order("sent_at", { ascending: false }).limit(50);
    if (!rows?.length) return { checked: 0, replied: 0 };
    const { marketingSender, threadReplyTimes, isYesReply } = await import("./marketing-send.server");
    const sender = await marketingSender();
    const replies = await threadReplyTimes(rows.map((r: { gmail_thread_id: string }) => r.gmail_thread_id), sender.email);
    let replied = 0;
    const now = new Date().toISOString();
    for (const r of rows as { id: string; status: string; gmail_thread_id: string }[]) {
      const at = replies.get(r.gmail_thread_id);
      const patch: Record<string, unknown> = { replies_checked_at: now };
      if (at) {
        patch["replied_at"] = at.at; replied++;
        if (isYesReply(at.snippet)) { patch["approved_at"] = at.at; if (["sent", "replied"].includes(r.status)) patch["status"] = "accepted"; }
        else if (r.status === "sent") patch["status"] = "replied";
      }
      await db.from("brand_outreach").update(patch).eq("id", r.id);
    }
    if (replied) await log(db, context.userId, "marketing_outreach_replies", null, null, String(replied));
    return { checked: rows.length, replied };
  });

/** Short-lived private link to the reel sent with an invitation (staff only). */
export const adminOutreachReelUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("brand_outreach").select("preview_path").eq("id", data.id).maybeSingle();
    if (!row?.preview_path) throw new Error("No reel was saved with this invitation.");
    const { data: signed, error } = await supabaseAdmin.storage.from("outreach-previews").createSignedUrl(row.preview_path, 600);
    if (error || !signed) throw new Error("Couldn't open this reel.");
    await log(supabaseAdmin, context.userId, "marketing_outreach_reel_view", null, data.id);
    return { url: signed.signedUrl };
  });

/** Invitation-only reels remain editable before brand approval; every entry checks staff on the server. */
export const adminOutreachReelDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), search: z.string().max(100).default(""), page: z.number().int().min(1).max(10000).default(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { outreachReelDetail } = await import("./outreach-reel.server");
    const result = await outreachReelDetail(db, data.id, data.search, data.page);
    await log(db, context.userId, "marketing_outreach_reel_review", null, data.id);
    return result;
  });

export const adminOpenOutreachReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), projectId: z.string().uuid(), confirmed: z.literal(true) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { openOutreachReel } = await import("./outreach-reel.server");
    return openOutreachReel(db, context.userId, data.id, data.projectId);
  });

export const adminReplaceOutreachReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), expectedPath: z.string().min(1).max(1000), media: previewMedia, confirmed: z.literal(true) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { replaceOutreachPreview } = await import("./outreach-reel.server");
    return replaceOutreachPreview(db, context.userId, data.id, data.expectedPath, data.media);
  });

export const adminDeleteOutreach = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { data: row } = await db.from("brand_outreach").select("preview_path").eq("id", data.id).maybeSingle();
    const { error } = await db.from("brand_outreach").delete().eq("id", data.id);
    if (error) throw new Error("Couldn't delete this invitation.");
    // Remove the preview file too, so a link opened earlier stops working at once.
    if (row?.preview_path) {
      const { count } = await db.from("brand_outreach").select("id", { count: "exact", head: true }).eq("preview_path", row.preview_path);
      if (!count) { const { error: rmErr } = await db.storage.from("outreach-previews").remove([row.preview_path]); if (rmErr) console.error("invite preview cleanup failed", rmErr.message); }
    }
    await log(db, context.userId, "marketing_outreach_delete", null, data.id);
    return { ok: true };
  });

export const adminDiagnoseMarketing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => marketingPeriod.parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { diagnoseMarketing } = await import("./marketing.server");
    await log(supabaseAdmin, context.userId, "marketing_diagnosis", null, `${data.days} days`);
    return diagnoseMarketing(supabaseAdmin, data.days);
  });

export const adminMarketingSender = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { marketingSender } = await import("./marketing-send.server");
    return marketingSender();
  });

export const adminCampaignOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { campaignOptions } = await import("./marketing-campaign.server");
    return campaignOptions();
  });

export const adminReviewCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => campaignInput.parse(input))
  .handler(async ({ data, context }): Promise<CampaignReview> => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { campaignAudience } = await import("./marketing-campaign.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const audience = await campaignAudience(data);
    let input = data;
    if (data.html?.trim()) {
      // Footer address comes from saved sender details, never the browser; the HTML must pass the server sanitiser.
      const settings = await outreachSettingsFrom(supabaseAdmin);
      if (!settings.mailingAddress) throw new Error("Add your business mailing address under Sender details before sending.");
      input = campaignInput.parse({ ...data, mailingAddress: settings.mailingAddress });
      const { campaignHtml } = await import("./marketing-campaign");
      campaignHtml(input);
    }
    const review = { requestId: crypto.randomUUID(), input, ...audience, expiresAt: new Date(Date.now() + 10 * 60000).toISOString() };
    const { error } = await supabaseAdmin.from("admin_audit_log").insert({ id: review.requestId, admin_user_id: context.userId,
      action: "marketing_campaign_review", workspace_id: null, target: data.listId, reason: JSON.stringify(review) });
    if (error) throw new Error("Couldn't save this review. Nothing was sent.");
    return review;
  });

export const adminSendCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => campaignApprovalInput.parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { campaignAudience, sendCampaign, hashCampaignToken } = await import("./marketing-campaign.server");
    const { data: row, error } = await supabaseAdmin.from("admin_audit_log").select("reason")
      .eq("id", data.requestId).eq("admin_user_id", context.userId).eq("action", "marketing_campaign_review").maybeSingle();
    if (error || !row?.reason) throw new Error("This review is unavailable or was already attempted. Nothing new was sent.");
    const stored = JSON.parse(row.reason) as CampaignReview;
    const input = campaignInput.parse(stored.input);
    const audience = await campaignAudience(input);
    checkCampaignAudience(stored, audience.listName, audience.recipients);
    const token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    const tokenHash = await hashCampaignToken(token);
    let campaignId: string | undefined;
    const reason = (status: string) => JSON.stringify({ ...stored, status, approvedAt: new Date().toISOString(), tokenHash, campaignId });
    return deliverCampaign(data, {
      claim: async () => {
        const { data: claimed, error: claimError } = await supabaseAdmin.from("admin_audit_log")
          .update({ action: "marketing_campaign_send", reason: reason("attempted") }).eq("id", data.requestId)
          .eq("admin_user_id", context.userId).eq("action", "marketing_campaign_review").select("id");
        if (claimError) throw new Error("Couldn't record your approval. Nothing was sent.");
        return !!claimed?.length;
      },
      send: () => sendCampaign(input, data.requestId, campaignContentUrl(getRequest().url, data.requestId, token), async (id) => {
        campaignId = id;
        const { error: saved } = await supabaseAdmin.from("admin_audit_log").update({ reason: reason("created") })
          .eq("id", data.requestId).eq("admin_user_id", context.userId).eq("action", "marketing_campaign_send");
        if (saved) throw new Error("Draft created, but its receipt could not be saved. Sending was stopped.");
      }),
      finish: async (status) => {
        const { error: finished } = await supabaseAdmin.from("admin_audit_log").update({ reason: reason(status) })
          .eq("id", data.requestId).eq("admin_user_id", context.userId).eq("action", "marketing_campaign_send");
        if (finished) throw new Error("Couldn't save the campaign result.");
      },
    });
  });

async function outreachSettingsFrom(db: any) {
  const { data } = await db.from("site_settings").select("value").eq("key", OUTREACH_SETTINGS_KEY).maybeSingle();
  return outreachSettings.parse(data?.value ?? {});
}

export const adminGetOutreachSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => outreachSettingsFrom(await adminDb(context)));

export const adminSaveOutreachSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => outreachSettings.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { error } = await db.from("site_settings").upsert({ key: OUTREACH_SETTINGS_KEY, value: data, updated_at: new Date().toISOString(), updated_by: context.userId });
    if (error) throw new Error("Couldn't save sender details.");
    await log(db, context.userId, "marketing_outreach_settings", null, null);
    return data;
  });

export const adminSendMarketingEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => marketingSendInput.parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const settings = await outreachSettingsFrom(supabaseAdmin);
    if (!settings.senderName || (!data.knownContact && !settings.mailingAddress)) throw new Error("Add your sender name and business mailing address before sending.");
    const { marketingSender, sendMarketingMessage } = await import("./marketing-send.server");
    const sender = await marketingSender();
    // Custom HTML is checked before the approval is claimed, so an unsendable email never burns a request.
    if (data.html?.trim()) assertSendableHtml(data.html);
    const messageId = `<${data.requestId}@gravitypants.com>`;
    let threadId: string | null = null;
    let inviteToken: string | undefined;
    if (data.outreachId && data.brand === "aimante") {
      const { data: inv } = await supabaseAdmin.from("brand_outreach").select("invite_token").eq("id", data.outreachId).maybeSingle();
      inviteToken = inv?.invite_token ?? undefined;
    }
    return deliverMarketingEmail(data, {
      claim: async () => {
        const { error } = await supabaseAdmin.from("admin_audit_log").insert({
          id: data.requestId, admin_user_id: context.userId, action: "marketing_email_send", workspace_id: null,
          target: data.to, reason: JSON.stringify({ status: "attempted", from: sender.email, subject: data.subject, cc: data.cc, knownContact: data.knownContact, content: data.html ? "html" : "standard" }),
        });
        if (error?.code === "23505") return false;
        if (error) throw new Error("Couldn't record your approval. Nothing was sent.");
        return true;
      },
      send: async (raw) => { const r = await sendMarketingMessage(raw); threadId = r.threadId; return r.id; },
      finish: async (status, gmailId) => {
        const { error } = await supabaseAdmin.from("admin_audit_log").update({
          reason: JSON.stringify({ status, from: sender.email, subject: data.subject, cc: data.cc, knownContact: data.knownContact, messageId: gmailId }),
        }).eq("id", data.requestId).eq("admin_user_id", context.userId).eq("action", "marketing_email_send");
        if (status === "sent" && data.outreachId && data.media) {
          const path = `${data.outreachId}/${data.media.name}`;
          const bytes = Uint8Array.from(atob(data.media.data), (c) => c.charCodeAt(0));
          const { error: upErr } = await supabaseAdmin.storage.from("outreach-previews").upload(path, bytes, { contentType: data.media.type, upsert: true });
          if (!upErr) await supabaseAdmin.from("brand_outreach").update({ preview_path: path }).eq("id", data.outreachId);
        }
        if (status === "sent" && data.outreachId) {
          await supabaseAdmin.from("brand_outreach").update({ status: "sent", sent_subject: data.subject, sent_to: data.to, sent_cc: data.cc, known_contact: data.knownContact, sent_at: new Date().toISOString(), gmail_thread_id: threadId, rfc_message_id: messageId, updated_at: new Date().toISOString() }).eq("id", data.outreachId);
        }
        if (error) throw new Error("Couldn't record the sending result.");
      },
    }, { fromEmail: sender.email, senderName: settings.senderName, mailingAddress: settings.mailingAddress, messageId, ...(data.outreachId ? { trackingId: data.outreachId } : {}), ...(inviteToken ? { inviteToken } : {}) });
  });

export const adminDraftFollowUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const { data: row } = await db.from("brand_outreach").select("brand,contact,offer,sent_subject,sent_to,sent_cc,known_contact,sent_at,follow_up_sent_at,gmail_thread_id,rfc_message_id,preview_path").eq("id", data.id).maybeSingle();
    if (!row || !followUpDue(row)) throw new Error("This invitation isn't ready for a follow-up.");
    const settings = await outreachSettingsFrom(db);
    const { draftFollowUp } = await import("./marketing.server");
    if (!row.gmail_thread_id || !row.rfc_message_id) throw new Error("The original invitation's Gmail details are missing. Nothing was drafted or sent.");
    const { readOriginalInvitation } = await import("./marketing-send.server");
    // Gmail can replace the supplied RFC Message-ID; the immutable send receipt stores its own id.
    const request = z.string().uuid().safeParse(row.rfc_message_id.replace(/^</, "").split("@")[0]);
    let gmailMessageId: string | undefined;
    if (request.success) {
      const { data: receipt } = await db.from("admin_audit_log").select("reason").eq("id", request.data).eq("action", "marketing_email_send").maybeSingle();
      const result = z.object({ status: z.literal("sent"), messageId: z.string() }).safeParse(receipt?.reason ? JSON.parse(receipt.reason) : null);
      if (result.success) gmailMessageId = result.data.messageId;
    }
    const original = await readOriginalInvitation(row.gmail_thread_id, row.rfc_message_id, gmailMessageId);
    await log(db, context.userId, "marketing_followup_draft", null, data.id);
    return { to: row.sent_to as string, cc: (row.sent_cc ?? []) as string[], knownContact: row.known_contact === true, hasPreview: !!row.preview_path, body: await draftFollowUp({ brand: row.brand, contact: row.contact, offer: row.offer, sender: settings.senderName, original }), subject: followUpSubject(original.subject || row.sent_subject || "") };
  });

export const adminSendFollowUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => marketingFollowUpInput.parse(input))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context);
    const settings = await outreachSettingsFrom(db);
    if (!settings.senderName || (!data.knownContact && !settings.mailingAddress)) throw new Error("Add your sender name and business mailing address before sending.");
    const { data: row } = await db.from("brand_outreach").select("offer,sent_subject,sent_to,sent_at,follow_up_sent_at,gmail_thread_id,rfc_message_id,preview_path").eq("id", data.id).maybeSingle();
    if (!row || !followUpDue(row) || !row.sent_to || !row.rfc_message_id) throw new Error("This invitation isn't ready for a follow-up.");
    let media;
    if (data.includePreview) {
      if (!row.preview_path?.startsWith(`${data.id}/`)) throw new Error("The original reel isn't available. Nothing was sent.");
      const { data: file, error } = await db.storage.from("outreach-previews").download(row.preview_path);
      if (error || !file || file.size > PREVIEW_MAX_BYTES) throw new Error("Couldn't load the original reel. Nothing was sent.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      media = previewMedia.parse({ name: row.preview_path.split("/").pop(), type: file.type, data: btoa(binary) });
    }
    const input = marketingSendInput.parse({ requestId: data.requestId, to: row.sent_to, cc: data.cc, knownContact: data.knownContact, subject: followUpSubject(row.sent_subject ?? ""), body: data.body, brand: row.offer === "aimante_preview" ? "aimante" : "gravitypants", ...(media ? { media } : {}), approved: true });
    // Claim: only one follow-up per invitation, even with concurrent clicks.
    const { data: claimed } = await db.from("brand_outreach").update({ follow_up_sent_at: new Date().toISOString() }).eq("id", data.id).is("follow_up_sent_at", null).select("id");
    if (!claimed?.length) return { status: "blocked" as const, message: "A follow-up was already sent for this brand." };
    const { marketingSender, sendMarketingMessage } = await import("./marketing-send.server");
    const sender = await marketingSender();
    try {
      const raw = marketingRawEmail(input, { fromEmail: sender.email, senderName: settings.senderName, mailingAddress: settings.mailingAddress, inReplyTo: row.rfc_message_id, messageId: `<${data.requestId}@gravitypants.com>`, trackingId: data.id });
      await sendMarketingMessage(raw, row.gmail_thread_id ?? undefined);
      await log(db, context.userId, "marketing_followup_send", null, data.id, JSON.stringify({ status: "sent", cc: input.cc, knownContact: input.knownContact }));
      return { status: "sent" as const, message: `Follow-up sent to ${row.sent_to}` };
    } catch {
      await log(db, context.userId, "marketing_followup_send", null, data.id, "unknown");
      return { status: "unknown" as const, message: "Sending could not be confirmed. Check Gmail Sent; it won't be retried automatically." };
    }
  });
export type AdminClient = Awaited<ReturnType<typeof clientRows>>[number];

export const checkAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await (context as any).supabase.rpc("has_role", { _user_id: (context as any).userId, _role: "admin" });
    return { admin: data === true };
  });

export const adminOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as any);
    const clients = await clientRows(db);
    const users = await allUsers(db);
    const since30 = new Date(Date.now() - 30 * 864e5);
    const { data: usage } = await db.from("export_usage").select("created_at").gte("created_at", since30.toISOString());
    const now = Date.now();
    const in3 = now + 3 * 864e5;
    const days: { day: string; signups: number; exports: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now - i * 864e5).toISOString().slice(0, 10);
      days.push({
        day: d,
        signups: users.filter((u) => u.created_at.slice(0, 10) === d).length,
        exports: (usage ?? []).filter((u: any) => u.created_at.slice(0, 10) === d).length,
      });
    }
    const trials = clients.filter((c) => c.plan === "trial" && c.trialEndsAt && new Date(c.trialEndsAt).getTime() > now);
    const ending = trials.filter((c) => new Date(c.trialEndsAt!).getTime() <= in3);
    const mrr = clients.reduce((s, c) => s + (c.paying ? (c.interval === "year" ? c.priceCents / 12 : c.priceCents) : 0), 0);
    return {
      signups7: users.filter((u) => new Date(u.created_at).getTime() > now - 7 * 864e5).length,
      activeTrials: trials.length,
      paying: clients.filter((c) => c.paying).length,
      mrrCents: Math.round(mrr),
      exportsMonth: clients.reduce((s, c) => s + c.exportsThisMonth, 0),
      trialsEnding3: ending.length,
      days,
      trialsEnding: trials.sort((a, b) => a.trialEndsAt!.localeCompare(b.trialEndsAt!)).slice(0, 8),
      paymentProblems: clients.filter((c) => c.status === "past_due"),
    };
  });

/** Signups in the last 30 days counted by first-touch ?ref= and utm_source (saved on profiles). */
export const adminSignupSources = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as any);
    const users = await allUsers(db);
    const since = Date.now() - 30 * 864e5;
    const ids = users.filter((u) => new Date(u.created_at).getTime() > since).map((u) => u.id);
    const { data } = ids.length ? await db.from("profiles").select("user_id, signup_ref, signup_utm_source").in("user_id", ids) : { data: [] };
    const byId = new Map((data ?? []).map((p: any) => [p.user_id, p]));
    const count = (key: "signup_ref" | "signup_utm_source") => {
      const m = new Map<string, number>();
      for (const id of ids) { const v = (byId.get(id) as any)?.[key] || "(none)"; m.set(v, (m.get(v) ?? 0) + 1); }
      return [...m].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
    };
    return { total: ids.length, byRef: count("signup_ref"), bySource: count("signup_utm_source") };
  });

export const adminClients = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => clientRows(await adminDb(context as any)));

export const adminClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const client = (await clientRows(db)).find((c) => c.id === data.id);
    if (!client) return null;
    const users = await allUsers(db);
    const [{ data: mem }, { data: ads }, { data: usage }, { data: exps }, { data: sess }] = await Promise.all([
      db.from("workspace_members").select("user_id, role").eq("workspace_id", data.id),
      db.from("projects").select("id, name, primary_format, thumbnail_url, updated_at").eq("workspace_id", data.id).is("deleted_at", null).eq("is_template", false).order("updated_at", { ascending: false }),
      db.from("export_usage").select("created_at").eq("workspace_id", data.id),
      db.from("exports").select("*").eq("workspace_id", data.id).order("created_at", { ascending: false }).limit(10),
      db.from("support_sessions").select("expires_at").eq("workspace_id", data.id).eq("admin_user_id", ctx.userId).is("ended_at", null).gt("expires_at", new Date().toISOString()).maybeSingle(),
    ]);
    const memberIds = (mem ?? []).map((m: any) => m.user_id as string);
    const { data: srcRows } = memberIds.length
      ? await db.from("profiles").select("user_id, signup_ref, signup_utm_source, signup_utm_medium, signup_utm_campaign, signup_landing_path, signup_referrer_host").in("user_id", memberIds)
      : { data: [] };
    const srcById = new Map((srcRows ?? []).map((p: any) => [p.user_id as string, p]));
    const byMonth: Record<string, number> = {};
    for (const u of usage ?? []) byMonth[u.created_at.slice(0, 7)] = (byMonth[u.created_at.slice(0, 7)] ?? 0) + 1;
    let invoices: { id: string; amount: number; status: string; created: number; url: string | null }[] = [];
    let next: { amount: number; date: number } | null = null;
    let stripeStatus: string | null = null;
    if (client.stripeCustomerId) {
      try {
        const { createStripeClient } = await import("@/lib/stripe.server");
        const stripe = createStripeClient(client.environment === "live" ? "live" : "sandbox");
        const list = await stripe.invoices.list({ customer: client.stripeCustomerId, limit: 6 });
        invoices = list.data.map((i) => ({ id: i.id ?? "", amount: i.amount_paid || i.amount_due, status: i.status ?? "", created: i.created, url: i.hosted_invoice_url ?? null }));
        const subs = await stripe.subscriptions.list({ customer: client.stripeCustomerId, limit: 1, status: "all" });
        stripeStatus = subs.data[0]?.status ?? null;
        try {
          const up = await stripe.invoices.createPreview({ customer: client.stripeCustomerId });
          next = { amount: up.amount_due, date: up.next_payment_attempt ?? up.period_end };
        } catch { /* no upcoming invoice */ }
      } catch (e) {
        console.error("stripe lookup failed", e);
      }
    }
    await log(db, ctx.userId, "view_client", data.id, client.name);
    const [{ data: pending }, { data: seatCount }] = await Promise.all([
      db.from("workspace_invites").select("id, email, role, expires_at").eq("workspace_id", data.id).is("accepted_at", null).gt("expires_at", new Date().toISOString()).order("created_at"),
      db.rpc("workspace_seats", { _ws: data.id }),
    ]);
    return {
      client,
      seats: (seatCount ?? 1) as number,
      invites: (pending ?? []) as { id: string; email: string; role: string; expires_at: string }[],
      members: (mem ?? []).map((m: any) => {
        const u = users.find((x) => x.id === m.user_id);
        return { userId: m.user_id as string, email: u?.email ?? "", role: m.role as string, lastSignIn: u?.last_sign_in_at ?? null, source: (srcById.get(m.user_id) ?? null) as Record<string, string | null> | null };
      }),
      ads: (ads ?? []) as { id: string; name: string; primary_format: string; thumbnail_url: string | null; updated_at: string }[],
      exportsByMonth: Object.entries(byMonth).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12),
      recentExports: (exps ?? []) as any[],
      invoices,
      next,
      stripeStatus,
      supportUntil: (sess?.expires_at ?? null) as string | null,
    };
  });

export const adminLogOpen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ projectId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const { data: p } = await db.from("projects").select("workspace_id, name").eq("id", data.projectId).maybeSingle();
    if (p) await log(db, ctx.userId, "open_ad", p.workspace_id, `${p.name} (${data.projectId})`);
    const { data: s } = await db.from("support_sessions").select("expires_at").eq("workspace_id", p?.workspace_id ?? "").eq("admin_user_id", ctx.userId).is("ended_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    return { supportUntil: (s?.expires_at ?? null) as string | null };
  });

const reason = z.string().trim().min(3).max(300);

const INVITE_ORIGIN = "https://gravitypants.com";

async function sendTeamInvite(db: any, ws: string, email: string, token: string, key: string) {
  const { data: w } = await db.from("workspaces").select("name").eq("id", ws).single();
  const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
  await sendTemplateEmail("invite", email, {
    templateData: { inviterName: "Gravity Pants support", workspaceName: w?.name ?? undefined, acceptUrl: `${INVITE_ORIGIN}/invite/${token}` },
    idempotencyKey: key,
  });
}

/** Staff invite someone to any client's team. The database still enforces the plan's seats and the one-team rule. */
export const adminTeamInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => adminTeamInviteInput.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const { data: ws } = await db.from("workspaces").select("id").eq("id", data.id).maybeSingle();
    if (!ws) return { error: "This client no longer exists." };
    const { data: mem } = await db.from("workspace_members").select("user_id").eq("workspace_id", data.id);
    const ids = new Set((mem ?? []).map((m: any) => m.user_id as string));
    if ((await allUsers(db)).some((u) => u.email.toLowerCase() === data.email && ids.has(u.id))) return { error: "That person is already on this team." };
    const { data: existing } = await db.from("workspace_invites").select("id").eq("workspace_id", data.id).eq("email", data.email).is("accepted_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
    if (existing) return { error: "That person already has a pending invite." };
    const { data: inv, error } = await db.from("workspace_invites").insert({ workspace_id: data.id, email: data.email, role: data.role, invited_by: ctx.userId }).select("token").single();
    if (error || !inv) return { error: inviteErrorMessage(error?.message ?? "") };
    await log(db, ctx.userId, "team_invite", data.id, `${data.email} · ${data.role}`);
    try {
      await sendTeamInvite(db, data.id, data.email, inv.token, `invite-${inv.token}`);
    } catch (e) {
      console.error("Invite email failed:", e);
      return { error: "The invite was created but the email couldn't be sent. Try Resend in a moment." };
    }
    return { ok: true };
  });

/** Staff resend or cancel a pending invite on a client's team. */
export const adminTeamInviteChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ inviteId: z.string().uuid(), action: z.enum(["resend", "cancel"]) }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const { data: inv } = await db.from("workspace_invites").select("id, token, email, workspace_id").eq("id", data.inviteId).is("accepted_at", null).maybeSingle();
    if (!inv) return { error: "That invite is no longer pending." };
    if (data.action === "cancel") {
      await db.from("workspace_invites").delete().eq("id", inv.id);
      await log(db, ctx.userId, "team_invite_cancel", inv.workspace_id, inv.email);
      return { ok: true };
    }
    try {
      await sendTeamInvite(db, inv.workspace_id, inv.email, inv.token, `invite-resend-${inv.token}-${Date.now()}`);
    } catch {
      return { error: "Couldn't send the email. Please try again." };
    }
    await log(db, ctx.userId, "team_invite_resend", inv.workspace_id, inv.email);
    return { ok: true };
  });

export const adminSupport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), start: z.boolean(), reason: z.string().max(300).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const now = new Date().toISOString();
    await db.from("support_sessions").update({ ended_at: now }).eq("workspace_id", data.id).eq("admin_user_id", ctx.userId).is("ended_at", null);
    if (data.start) {
      const r = reason.parse(data.reason ?? "");
      await db.from("support_sessions").insert({ admin_user_id: ctx.userId, workspace_id: data.id, reason: r });
      await log(db, ctx.userId, "support_start", data.id, null, r);
    } else await log(db, ctx.userId, "support_end", data.id);
    return { ok: true };
  });

async function removeTree(store: any, prefix: string) {
  const { data, error } = await store.list(prefix, { limit: 1000 });
  assertClientActionResult({ error });
  const files: string[] = [];
  for (const f of data ?? []) {
    const p = `${prefix}/${f.name}`;
    if (f.id) files.push(p);
    else await removeTree(store, p);
  }
  if (files.length) assertClientActionResult(await store.remove(files));
}

export const adminAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      action: z.enum(["extend_trial", "comp_plan", "end_comp", "reset_exports", "suspend", "unsuspend", "delete"]),
      reason,
      days: z.number().int().min(1).max(365).optional(),
      plan: z.enum(["starter", "simple", "business", "team"]).optional(),
      until: z.string().optional(),
      confirmName: z.string().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const { data: w } = await db.from("workspaces").select("id, name").eq("id", data.id).maybeSingle();
    if (!w) throw new Error("Client not found");
    const { data: b } = await db.from("workspace_billing").select("*").eq("workspace_id", data.id).maybeSingle();
    let target = "";
    switch (data.action) {
      case "extend_trial": {
        const base = Math.max(Date.now(), b?.trial_ends_at ? new Date(b.trial_ends_at).getTime() : 0);
        const until = new Date(base + (data.days ?? 7) * 864e5).toISOString();
        assertClientActionResult(await db.from("workspace_billing").update({ trial_ends_at: until }).eq("workspace_id", data.id));
        target = `+${data.days ?? 7} days → ${until.slice(0, 10)}`;
        break;
      }
      case "comp_plan": {
        if (!data.plan || !data.until || isNaN(Date.parse(data.until))) throw new Error("Pick a plan and an end date");
        assertClientActionResult(await db.from("workspace_billing").update({ comp_plan: data.plan, comp_until: new Date(data.until).toISOString() }).eq("workspace_id", data.id));
        target = `${data.plan} until ${data.until.slice(0, 10)}`;
        break;
      }
      case "end_comp":
        assertClientActionResult(await db.from("workspace_billing").update({ comp_plan: null, comp_until: null }).eq("workspace_id", data.id));
        break;
      case "reset_exports": {
        const since = b?.current_period_start ?? new Date(Date.now() - 31 * 864e5).toISOString();
        assertClientActionResult(await db.from("export_usage").delete().eq("workspace_id", data.id).gte("created_at", since));
        break;
      }
      case "suspend":
        assertClientActionResult(await db.from("workspaces").update({ suspended_at: new Date().toISOString() }).eq("id", data.id));
        break;
      case "unsuspend":
        assertClientActionResult(await db.from("workspaces").update({ suspended_at: null }).eq("id", data.id));
        break;
      case "delete": {
        if (data.confirmName !== w.name) throw new Error("Type the workspace name exactly to delete it");
        if (b?.stripe_subscription_id) {
          try {
            const { createStripeClient } = await import("@/lib/stripe.server");
            await createStripeClient(b.environment === "live" ? "live" : "sandbox").subscriptions.cancel(b.stripe_subscription_id);
          } catch (e) {
            console.error("cancel failed", e);
            throw new Error("Couldn't cancel this client's subscription. The client was not deleted.");
          }
        }
        const { preserveWorkspaceReels } = await import("./reel-retention.server");
        const keptReels = await preserveWorkspaceReels(db, data.id);
        await removeTree(db.storage.from("media"), data.id);
        await removeTree(db.storage.from("reel-thumbnails"), data.id);
        await removeTree(db.storage.from("brand-assets"), data.id);
        const { data: ps, error: projectsError } = await db.from("projects").select("id").eq("workspace_id", data.id);
        assertClientActionResult({ error: projectsError });
        const ids = (ps ?? []).map((p: any) => p.id);
        if (ids.length) assertClientActionResult(await db.from("frames").delete().in("project_id", ids));
        for (const t of ["projects", "assets", "brand_kit", "export_usage", "exports", "workspace_billing", "support_sessions", "workspace_members"])
          assertClientActionResult(await db.from(t).delete().eq("workspace_id", data.id));
        assertClientActionResult(await db.from("workspaces").delete().eq("id", data.id));
        target = keptReels.reels ? `${w.name} (kept ${keptReels.reels} published reels)` : w.name;
        break;
      }
    }
    assertClientActionResult(await db.from("admin_audit_log").insert({ admin_user_id: ctx.userId, action: data.action,
      workspace_id: data.action === "delete" ? null : data.id, target: target || w.name, reason: data.reason }));
    return { ok: true };
  });

async function myWorkspaceIds(db: any, userId: string): Promise<string[]> {
  const { data } = await db.from("workspace_members").select("workspace_id").eq("user_id", userId);
  return (data ?? []).map((m: any) => m.workspace_id as string);
}

export const adminExports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as any);
    const [{ data: ex }, { data: ws }, { data: ps }, mine] = await Promise.all([
      db.from("exports").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("workspaces").select("id, name"),
      db.from("projects").select("id, name"),
      myWorkspaceIds(db, (context as any).userId),
    ]);
    return ((ex ?? []) as any[]).map((e) => ({
      id: e.id as string,
      workspaceId: e.workspace_id as string,
      client: (ws ?? []).find((w: any) => w.id === e.workspace_id)?.name ?? "Deleted",
      ad: (ps ?? []).find((p: any) => p.id === e.project_id)?.name ?? "Deleted ad",
      channels: e.channels as string[],
      formats: e.formats as string[],
      bytes: Number(e.total_bytes),
      status: e.status as string,
      error: e.error as string | null,
      created_at: e.created_at as string,
      mine: mine.includes(e.workspace_id),
    }));
  });

/** Staff testing aid: deletes one of the admin's OWN exports — files plus the usage record, so the export is given back. */
export const adminDeleteOwnExport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const { data: e } = await db.from("exports").select("id, workspace_id, project_id, stamp").eq("id", data.id).maybeSingle();
    if (!e) throw new Error("Export not found");
    if (!(await myWorkspaceIds(db, ctx.userId)).includes(e.workspace_id)) throw new Error("You can only delete exports from your own account");
    if (e.project_id && e.stamp) await removeTree(db.storage.from("media"), `${e.workspace_id}/exports/${e.project_id}/${e.stamp}`);
    await db.from("export_usage").delete().eq("workspace_id", e.workspace_id).eq("stamp", e.stamp);
    await db.from("exports").delete().eq("id", e.id);
    await log(db, ctx.userId, "delete_own_export", e.workspace_id, e.stamp, "Test export removed");
    return { ok: true };
  });

export const adminAdmins = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as any);
    const users = await allUsers(db);
    const { data: roles } = await db.from("user_roles").select("user_id").eq("role", "admin");
    const ids = ((roles ?? []) as any[]).map((r) => r.user_id as string);
    const { data } = ids.length ? await db.from("profiles").select("user_id, display_name").in("user_id", ids) : { data: [] };
    return ids.map((id) => {
      const u = users.find((x) => x.id === id);
      const p = ((data ?? []) as any[]).find((x) => x.user_id === id);
      return { userId: id, email: u?.email ?? "", name: (p?.display_name ?? null) as string | null, lastSignIn: u?.last_sign_in_at ?? null };
    });
  });

export const adminSetAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().email().optional(), userId: z.string().uuid().optional(), grant: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const users = await allUsers(db);
    const u = data.userId ? users.find((x) => x.id === data.userId) : users.find((x) => x.email.toLowerCase() === data.email?.toLowerCase());
    if (!u) throw new Error("No account uses that email. They need to sign up first.");
    if (!data.grant) {
      const { count } = await db.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin");
      if ((count ?? 0) <= 1) throw new Error("You can't remove the last admin.");
      await db.from("user_roles").delete().eq("user_id", u.id).eq("role", "admin");
    } else {
      await db.from("user_roles").upsert({ user_id: u.id, role: "admin" }, { onConflict: "user_id,role" });
    }
    await log(db, ctx.userId, data.grant ? "grant_admin" : "revoke_admin", null, u.email);
    return { ok: true };
  });

export const adminAudit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as any);
    const [users, { data: rows }, { data: ws }] = await Promise.all([
      allUsers(db),
      db.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(1000),
      db.from("workspaces").select("id, name"),
    ]);
    return ((rows ?? []) as any[]).map((r) => ({
      id: r.id as string,
      admin: users.find((u) => u.id === r.admin_user_id)?.email ?? "",
      action: r.action as string,
      workspaceId: r.workspace_id as string | null,
      client: (ws ?? []).find((w: any) => w.id === r.workspace_id)?.name ?? (r.workspace_id ? "Deleted" : ""),
      target: r.target as string | null,
      reason: r.reason as string | null,
      created_at: r.created_at as string,
    }));
  });

/** Invites a new client by email with a complimentary plan (no payment). Creates their workspace up front. */
export const adminInviteClient = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      email: z.string().trim().toLowerCase().email(),
      name: z.string().trim().max(80).optional(),
      plan: z.enum(["starter", "simple", "business", "team"]),
      until: z.string().refine((v) => !isNaN(Date.parse(v)) && Date.parse(v) > Date.now(), "Pick a future end date"),
      reason,
    }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ ok: true; workspaceId: string } | { error: string }> => {
    const ctx = context as any as Ctx;
    const db = await adminDb(ctx);
    const existing = (await allUsers(db)).find((u) => u.email.toLowerCase() === data.email);
    if (existing) return { error: "That email already has an account. Open the client and use Give free plan instead." };
    const { data: inv, error } = await db.auth.admin.inviteUserByEmail(data.email, {
      redirectTo: "https://gravitypants.com/signup?invited=1",
      data: data.name ? { full_name: data.name } : {},
    });
    if (error || !inv?.user) return { error: "Couldn't send the invite email. Please try again." };
    const uid = inv.user.id;
    await db.from("profiles").upsert({ user_id: uid, display_name: data.name || null }, { onConflict: "user_id" });
    const wsName = `${data.name || data.email.split("@")[0]}'s ads`;
    const { data: ws, error: wErr } = await db.from("workspaces").insert({ name: wsName, owner_id: uid }).select("id").single();
    if (wErr || !ws) return { error: "Invite sent, but the workspace couldn't be created." };
    await db.from("brand_kit").insert({ workspace_id: ws.id });
    await db.from("workspace_members").insert({ workspace_id: ws.id, user_id: uid, role: "owner" });
    const { data: bill } = await db.from("workspace_billing").select("workspace_id").eq("workspace_id", ws.id).maybeSingle();
    const comp = { comp_plan: data.plan, comp_until: new Date(data.until).toISOString() };
    if (bill) await db.from("workspace_billing").update(comp).eq("workspace_id", ws.id);
    else await db.from("workspace_billing").insert({ workspace_id: ws.id, ...comp });
    await log(db, ctx.userId, "invite_client", ws.id, `${data.email} · ${data.plan} until ${data.until.slice(0, 10)}`, data.reason);
    try {
      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
      const { data: adminUser } = await db.auth.admin.getUserById(ctx.userId);
      await sendTemplateEmail("client-invite-copy", "help@gravitypants.com", {
        templateData: {
          clientEmail: data.email,
          clientName: data.name || undefined,
          plan: data.plan.charAt(0).toUpperCase() + data.plan.slice(1),
          until: data.until.slice(0, 10),
          reason: data.reason || undefined,
          adminEmail: adminUser?.user?.email ?? undefined,
        },
        idempotencyKey: `client-invite-copy-${ws.id}`,
      });
    } catch {
      // The client invite itself was sent; the staff copy is best-effort.
    }
    return { ok: true, workspaceId: ws.id };
  });

/** Staff inbox: every client support message, newest first. */
export const adminSupportTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminDb(context as any);
    const [{ data: t, error: ticketError }, { data: ws }, users, { data: replies, error: replyError }] = await Promise.all([
      db.from("support_tickets").select("*").order("created_at", { ascending: false }).limit(500),
      db.from("workspaces").select("id, name"),
      allUsers(db),
      db.from("support_ticket_replies").select("id, ticket_id, message, delivery_status, created_at, sent_at").order("created_at"),
    ]);
    if (ticketError || replyError) throw new Error("Couldn't load client messages");
    const wsName = new Map(((ws ?? []) as any[]).map((w) => [w.id, w.name as string]));
    const email = new Map(users.map((u) => [u.id, u.email]));
    return ((t ?? []) as any[]).map((r) => ({
      id: r.id as string,
      workspaceId: r.workspace_id as string,
      client: wsName.get(r.workspace_id) ?? "Unknown",
      email: email.get(r.user_id) ?? "",
      topic: r.topic as string,
      message: r.message as string,
      priority: r.priority === "priority",
      status: r.status as "open" | "answered" | "closed",
      created_at: r.created_at as string,
      replies: ((replies ?? []) as any[]).filter((reply) => reply.ticket_id === r.id).map((reply) => ({
        id: reply.id as string, message: reply.message as string,
        deliveryStatus: reply.delivery_status as ReplyDelivery,
        createdAt: reply.created_at as string,
      })),
    }));
  });

export const adminSetTicketStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["open", "answered", "closed"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context as any);
    const { data: row, error } = await db.from("support_tickets").update({ status: data.status }).eq("id", data.id).select("workspace_id").single();
    if (error || !row) throw new Error("Couldn't update the message");
    await log(db, (context as any).userId, `support_ticket_${data.status}`, row.workspace_id, data.id);
    return { ok: true };
  });

export const adminReplyToTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => supportReplyInput.parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminDb(context as any);
    const { data: ticket, error: ticketError } = await db.from("support_tickets").select("id, workspace_id, user_id, message").eq("id", data.id).single();
    if (ticketError || !ticket) throw new Error("Message not found");
    const { data: user, error: userError } = await db.auth.admin.getUserById(ticket.user_id);
    const recipient = user?.user?.email;
    if (userError || !recipient) throw new Error("This client has no email address to reply to");
    const { error: insertError } = await db.from("support_ticket_replies").upsert({
      id: data.replyId, ticket_id: ticket.id, workspace_id: ticket.workspace_id,
      admin_user_id: context.userId, message: data.message, recipient_email: recipient,
    }, { onConflict: "id", ignoreDuplicates: true });
    if (insertError) throw new Error("Couldn't save your reply");
    const { data: reply, error: readError } = await db.from("support_ticket_replies").select("*").eq("id", data.replyId).single();
    if (readError || !reply || reply.ticket_id !== ticket.id || reply.admin_user_id !== context.userId || reply.message !== data.message) {
      throw new Error("This reply has changed. Reload the page before sending.");
    }
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const result = await deliverSupportReply(reply.delivery_status, {
      send: () => sendTemplateEmail("support-reply", reply.recipient_email, {
        templateData: { message: reply.message, originalMessage: ticket.message, ticketId: ticket.id },
        idempotencyKey: `support-reply-${reply.id}`, replyTo: "help@gravitypants.com",
      }),
      saveDelivery: async (status) => {
        const { error } = await db.from("support_ticket_replies").update({ delivery_status: status, sent_at: status === "sent" ? new Date().toISOString() : null }).eq("id", reply.id);
        if (error) throw new Error("Couldn't update delivery status. Retry the saved reply.");
      },
      markAnswered: async () => {
        const { error } = await db.from("support_tickets").update({ status: "answered" }).eq("id", ticket.id);
        if (error) throw new Error("Reply sent, but the message status couldn't be updated. Retry the saved reply.");
      },
    });
    await log(db, context.userId, result.sent ? "support_ticket_reply_sent" : "support_ticket_reply_suppressed", ticket.workspace_id, reply.id);
    return result;
  });

/* ---------- Custom HTML: test sends and saved templates (staff only) ---------- */
const testSendInput = z.object({
  requestId: z.string().uuid(),
  subject: z.string().trim().min(1).max(190).refine((v) => !/[\r\n]/.test(v)),
  body: z.string().trim().max(5000).default(""),
  html: z.string().max(400_000).optional(),
  brand: z.enum(["gravitypants", "aimante"]).default("gravitypants"),
  approved: z.literal(true),
});
/** Sends only to the signed-in staff member's own address; audited as a test, never touches outreach rows or threads. */
export const adminSendTestEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => testSendInput.parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const to = (context as any).claims?.email as string | undefined;
    if (!to) throw new Error("Your account has no email address to send the test to.");
    if (data.html?.trim()) assertSendableHtml(data.html);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const settings = await outreachSettingsFrom(supabaseAdmin);
    if (!settings.senderName || !settings.mailingAddress) throw new Error("Add your sender name and business mailing address before sending.");
    const { marketingSender, sendMarketingRaw } = await import("./marketing-send.server");
    const sender = await marketingSender();
    const input = marketingSendInput.parse({ requestId: data.requestId, to, cc: [], knownContact: false, subject: `[TEST] ${data.subject}`, body: data.body, ...(data.html ? { html: data.html } : {}), brand: data.brand, approved: true });
    return deliverMarketingEmail(input, {
      claim: async () => {
        const { error } = await supabaseAdmin.from("admin_audit_log").insert({ id: data.requestId, admin_user_id: context.userId, action: "marketing_email_test", workspace_id: null, target: to,
          reason: JSON.stringify({ status: "attempted", test: true, from: sender.email, subject: input.subject, content: data.html ? "html" : "standard" }) });
        if (error?.code === "23505") return false;
        if (error) throw new Error("Couldn't record your approval. Nothing was sent.");
        return true;
      },
      send: (raw) => sendMarketingRaw(raw),
      finish: async (status, messageId) => {
        await supabaseAdmin.from("admin_audit_log").update({ reason: JSON.stringify({ status, test: true, from: sender.email, subject: input.subject, messageId }) })
          .eq("id", data.requestId).eq("admin_user_id", context.userId).eq("action", "marketing_email_test");
      },
    }, { fromEmail: sender.email, senderName: settings.senderName, mailingAddress: settings.mailingAddress, messageId: `<${data.requestId}@gravitypants.com>` });
  });

export const templateInput = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Name the template.").max(120),
  subject: z.string().trim().max(200).refine((v) => !/[\r\n]/.test(v), "Subject must be one line.").default(""),
  html: z.string().min(1, "Add the template's HTML.").max(400_000),
});
export type MarketingTemplate = { id: string; name: string; subject: string; html: string; created_at: string; updated_at: string };
const TEMPLATE_COLS = "id,name,subject,html,created_at,updated_at";

export const adminListEmailTemplates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MarketingTemplate[]> => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { data, error } = await context.supabase.from("marketing_email_templates").select(TEMPLATE_COLS).order("updated_at", { ascending: false }).limit(200);
    if (error) throw new Error("Couldn't load templates.");
    return data as MarketingTemplate[];
  });

/** Saves the sanitised HTML; templates with blocking problems (like http:// links) are refused. */
export const adminSaveEmailTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => templateInput.parse(input))
  .handler(async ({ data, context }): Promise<MarketingTemplate> => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const prepared = prepareEmailHtml(data.html);
    if (prepared.errors.length) throw new Error(prepared.errors[0]);
    const row = { name: data.name, subject: data.subject, html: prepared.html, updated_by: context.userId, updated_at: new Date().toISOString() };
    const query = data.id
      ? context.supabase.from("marketing_email_templates").update(row).eq("id", data.id)
      : context.supabase.from("marketing_email_templates").insert({ ...row, created_by: context.userId });
    const { data: saved, error } = await query.select(TEMPLATE_COLS).single();
    if (error || !saved) throw new Error("Couldn't save the template.");
    await log((await import("@/integrations/supabase/client.server")).supabaseAdmin, context.userId, data.id ? "marketing_template_update" : "marketing_template_create", null, saved.id);
    return saved as MarketingTemplate;
  });

export const adminDeleteEmailTemplate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    requireMarketingAdmin(await context.supabase.rpc("is_platform_admin"));
    const { error } = await context.supabase.from("marketing_email_templates").delete().eq("id", data.id);
    if (error) throw new Error("Couldn't delete the template.");
    await log((await import("@/integrations/supabase/client.server")).supabaseAdmin, context.userId, "marketing_template_delete", null, data.id);
    return { ok: true };
  });


/* ── Business (legacy) customers and their move offer ── */

export type BusinessLegacyRow = {
  id: string; name: string; ownerEmail: string; plan: string; onBusiness: boolean; comp: boolean; status: string;
  renewsAt: string | null; endsAtPeriodEnd: boolean; sentAt: string | null; choice: string | null; chosenAt: string | null;
};

/** Everyone still on Business, plus those who already moved off it through the offer. */
export const adminListBusinessLegacy = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<BusinessLegacyRow[]> => {
    const db = await adminDb(context as Ctx);
    const { data: bills } = await db.from("workspace_billing")
      .select("workspace_id, plan, status, current_period_end, cancel_at_period_end, comp_plan, comp_until, business_offer_sent_at, business_offer_choice, business_offer_chosen_at")
      .or("plan.in.(business,business_yearly),comp_plan.in.(business,business_yearly),business_offer_choice.not.is.null,business_offer_sent_at.not.is.null");
    const rows = (bills ?? []) as any[];
    if (!rows.length) return [];
    const ids = rows.map((b) => b.workspace_id);
    const [{ data: ws }, users] = await Promise.all([db.from("workspaces").select("id, name, owner_id").in("id", ids), allUsers(db)]);
    const wsBy = new Map(((ws ?? []) as any[]).map((w) => [w.id, w]));
    const emailBy = new Map(users.map((u) => [u.id, u.email]));
    return rows.map((b) => {
      const w: any = wsBy.get(b.workspace_id) ?? {};
      const comp = !!b.comp_plan && /^business/.test(b.comp_plan) && !!b.comp_until && new Date(b.comp_until) > new Date();
      const paying = /^business/.test(b.plan ?? "") && (b.status !== "canceled" || (!!b.current_period_end && new Date(b.current_period_end) > new Date()));
      return {
        id: b.workspace_id, name: w.name ?? "Deleted workspace", ownerEmail: emailBy.get(w.owner_id) ?? "",
        plan: comp ? b.comp_plan : b.plan, onBusiness: comp || paying, comp, status: b.status ?? "none",
        renewsAt: comp ? b.comp_until : b.current_period_end ?? null, endsAtPeriodEnd: !!b.cancel_at_period_end,
        sentAt: b.business_offer_sent_at ?? null, choice: b.business_offer_choice ?? null, chosenAt: b.business_offer_chosen_at ?? null,
      };
    }).filter((r) => r.onBusiness || r.choice || r.sentAt) // an expired staff-given Business plan is no longer on Business
      .sort((x, y) => Number(y.onBusiness) - Number(x.onBusiness) || (x.renewsAt ?? "").localeCompare(y.renewsAt ?? ""));
  });

/** Sends the approved Business options email to one workspace owner, once. The claim on the sent date blocks a second send. */
export const adminSendBusinessOffer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ workspaceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; email: string } | { error: string }> => {
    const ctx = context as Ctx;
    const db = await adminDb(ctx);
    const { data: owner } = await db.from("workspace_members").select("user_id").eq("workspace_id", data.workspaceId).eq("role", "owner").maybeSingle();
    const { data: u } = owner ? await db.auth.admin.getUserById(owner.user_id) : { data: null };
    const email = u?.user?.email as string | undefined;
    if (!owner || !email) return { error: "This workspace has no owner email to send to." };
    const sentAt = new Date().toISOString();
    const { data: claimed } = await db.from("workspace_billing").update({ business_offer_sent_at: sentAt })
      .eq("workspace_id", data.workspaceId).in("plan", ["business", "business_yearly"]).is("business_offer_sent_at", null).is("business_offer_choice", null)
      .select("workspace_id");
    if (!claimed?.length) return { error: "The offer was already sent, or this workspace is no longer paying for Business." };
    const release = () => db.from("workspace_billing").update({ business_offer_sent_at: null }).eq("workspace_id", data.workspaceId).eq("business_offer_sent_at", sentAt);
    try {
      const [{ sendTemplateEmail }, { offerDeadline }, { data: p }] = await Promise.all([
        import("@/lib/email-templates/send-email"), import("./business-offer"),
        db.from("profiles").select("display_name").eq("user_id", owner.user_id).maybeSingle(),
      ]);
      const deadline = offerDeadline(sentAt)!.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
      const res = await sendTemplateEmail("business-plan-options", email, {
        templateData: { name: p?.display_name ?? undefined, deadline },
        idempotencyKey: `business-plan-options-${data.workspaceId}`,
        replyTo: "help@gravitypants.com",
      });
      if (!res.sent) { await release(); return { error: "This customer has unsubscribed from our emails, so the offer was not sent. Contact them another way." }; }
    } catch (e) {
      console.error("Business offer email failed", e);
      await release();
      return { error: "The email could not be sent. Nothing was recorded; try again." };
    }
    await log(db, ctx.userId, "business_offer_sent", data.workspaceId, email);
    return { ok: true, email };
  });

/* ── Shopify stores: staff-set plans for custom-app stores ── */
export type ShopifyStoreRow = {
  shop: string; name: string; app: "public" | "custom"; source: "web" | "shopify"; plan: string;
  staffPlan: "free" | "starter" | "team"; staffUntil: string | null; installedAt: string | null; uninstalledAt: string | null;
};

export const adminListShopifyStores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ShopifyStoreRow[]> => {
    const db = await adminDb(context as Ctx);
    const { staffPlanNow } = await import("@/lib/shopify/app-pricing");
    const { data } = await db.from("shopify_shops")
      .select("shop_domain, display_host, shop_name, app, billing_source, plan_handle, staff_plan, staff_plan_until, installed_at, uninstalled_at")
      .order("installed_at", { ascending: false }).limit(500);
    return ((data ?? []) as any[]).map((r) => ({
      shop: r.shop_domain, name: r.shop_name || r.display_host || r.shop_domain, app: r.app === "custom" ? "custom" : "public",
      source: r.app === "custom" && r.billing_source === "web" ? "web" : "shopify", plan: r.plan_handle ?? "free",
      staffPlan: staffPlanNow({ plan: r.staff_plan, until: r.staff_plan_until }), staffUntil: r.staff_plan ? r.staff_plan_until ?? null : null,
      installedAt: r.installed_at ?? null, uninstalledAt: r.uninstalled_at ?? null,
    }));
  });

export const adminSetShopPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(async (d) => (await import("@/lib/shopify/app-pricing")).staffPlanInput.parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true } | { error: string }> => {
    const ctx = context as Ctx;
    const db = await adminDb(ctx);
    const { data: row } = await db.from("shopify_shops").select("shop_domain, app, workspace_id").eq("shop_domain", data.shop).maybeSingle();
    if (!row) return { error: "Store not found." };
    if (row.app !== "custom") return { error: "This store uses the App Store app, so its plan comes from its Shopify subscription." };
    let ws = row.workspace_id as string | null;
    if (!ws) ws = ((await db.rpc("ensure_shop_workspace", { _shop: data.shop })).data as string | null) ?? null;
    if (!ws) return { error: "Couldn't set up this store's space. Try again." };
    const paid = data.plan !== "free";
    const until = paid && data.until ? new Date(`${data.until}T23:59:59Z`).toISOString() : null;
    const { error } = await db.from("shopify_shops").update({ staff_plan: paid ? data.plan : null, staff_plan_until: until }).eq("shop_domain", data.shop);
    if (error) return { error: "Couldn't save the plan. Try again." };
    const { saveShopPlan } = await import("@/lib/shopify/app-pricing.server");
    await saveShopPlan(db, data.shop, ws, { handle: data.plan, period: null, checkedAt: new Date().toISOString(), cycleStart: null, cycleEnd: null, cancelAtEnd: false });
    await log(db, ctx.userId, "shop_plan", ws, data.shop, `${data.plan}${until ? ` until ${data.until}` : paid ? ", no end date" : ""}`);
    return { ok: true };
  });

// Blog drafts stay staff-only; the public table contains only explicitly approved snapshots.
export const adminBlogList = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ page: z.number().int().min(1).max(10000) }).parse(d))
  .handler(async ({ data, context }): Promise<{ rows: BlogListRow[]; total: number }> => {
    const ctx = context as Ctx, db = await adminDb(ctx);
    const offset = (data.page - 1) * 12;
    const { data: rows, error, count } = await db.from("blog_drafts").select("id,title:doc->>title,slug:doc->>slug,tag:doc->>tag,updated_at", { count: "exact" }).order("updated_at", { ascending: false }).order("id").range(offset, offset + 11);
    if (error) throw new Error("Couldn't load blog drafts.");
    const ids = (rows ?? []).map((r: { id: string }) => r.id);
    const { data: published, error: publishedError } = ids.length ? await db.from("blog_publications").select("id,published_at").in("id", ids) : { data: [], error: null };
    if (publishedError) throw new Error("Couldn't check article publication status.");
    await log(db, ctx.userId, "blog.list", null);
    return { rows: (rows ?? []).map((r: { id: string; title: string; slug: string; tag: string; updated_at: string }) => ({ ...r, publishedAt: published?.find((p: { id: string }) => p.id === r.id)?.published_at as string | undefined ?? null })), total: (count ?? 0) as number };
  });
export const adminBlogGet = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string() }).parse(d))
  .handler(async ({ data, context }): Promise<BlogDraft | null> => {
    const ctx = context as Ctx, db = await adminDb(ctx);
    if (!z.string().uuid().safeParse(data.id).success) return null;
    const { data: row, error } = await db.from("blog_drafts").select("id,doc,review_notes,updated_at").eq("id", data.id).maybeSingle();
    if (error) throw new Error("Couldn't load this draft.");
    if (!row) return null;
    const { data: live, error: liveError } = await db.from("blog_publications").select("published_at").eq("id", data.id).maybeSingle();
    if (liveError) throw new Error("Couldn't check publication status.");
    await log(db, ctx.userId, "blog.read", null, data.id);
    const doc = blogDocSchema.parse(row.doc);
    const { resolveBlogVisuals } = await import('@/lib/site/blog-visuals.server');
    return { id: row.id, doc, reviewNotes: row.review_notes, updatedAt: row.updated_at, publishedAt: live?.published_at ?? null, visualSources: await resolveBlogVisuals(doc.visuals ?? []) };
  });
export const adminBlogSave = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => blogSaveSchema.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx, db = await adminDb(ctx);
    if (reservedBlogSlug(data.doc.slug)) throw new Error("That slug belongs to an existing blog article. Choose another.");
    const { assertArticleUploads } = await import('@/lib/site/blog-visuals');
    assertArticleUploads(data.doc.visuals ?? [], data.id ?? 'new');
    const values = { doc: data.doc, review_notes: data.reviewNotes, updated_at: new Date().toISOString() };
    const query = data.id ? db.from("blog_drafts").update(values).eq("id", data.id).eq("updated_at", data.updatedAt) : db.from("blog_drafts").insert(values);
    const { data: row, error } = await query.select("id,updated_at").maybeSingle();
    if (error) throw new Error(error.code === "23505" ? "That slug is already used by another draft." : "Couldn't save this draft.");
    if (!row) throw new Error("This draft changed elsewhere. Reload it before saving.");
    await log(db, ctx.userId, "blog.save", null, row.id);
    return { id: row.id as string, updatedAt: row.updated_at as string };
  });
export const adminBlogAction = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => blogActionSchema.parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx, db = await adminDb(ctx);
    const { data: row, error: readError } = await db.from("blog_drafts").select("doc,updated_at").eq("id", data.id).maybeSingle();
    if (readError || !row) throw new Error("This draft could not be found.");
    if (row.updated_at !== data.updatedAt) throw new Error("This draft changed elsewhere. Reload it before continuing.");
    if (data.action === "publish") {
      const doc = publicationDoc(blogDocSchema.parse(row.doc));
      const { assertArticleUploads } = await import('@/lib/site/blog-visuals');
      assertArticleUploads(doc.visuals ?? [], data.id);
      if (reservedBlogSlug(doc.slug)) throw new Error("That slug belongs to an existing blog article.");
      const { error } = await db.from("blog_publications").upsert({ id: data.id, doc, published_at: new Date().toISOString() });
      if (error) throw new Error("Couldn't publish this article.");
    } else {
      const { error } = await db.from(data.action === "delete" ? "blog_drafts" : "blog_publications").delete().eq("id", data.id);
      if (error) throw new Error(`Couldn't ${data.action} this article.`);
    }
    await log(db, ctx.userId, `blog.${data.action}`, null, data.id);
    return { ok: true as const };
  });

export const adminBlogVisualUpload = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), type: z.enum(['image/png', 'image/jpeg', 'image/webp']), size: z.number().int().min(1).max(10 * 1024 * 1024) }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as Ctx, db = await adminDb(ctx);
    const { data: row } = await db.from('blog_drafts').select('id').eq('id', data.id).maybeSingle();
    if (!row) throw new Error('Save this draft before adding an uploaded image.');
    const ext = data.type === 'image/png' ? 'png' : data.type === 'image/jpeg' ? 'jpg' : 'webp';
    const path = `${data.id}/${crypto.randomUUID()}.${ext}`;
    const { data: slot, error } = await db.storage.from('blog-visuals').createSignedUploadUrl(path);
    if (error || !slot) throw new Error("Couldn't prepare the image upload.");
    await log(db, ctx.userId, 'blog.image.upload', null, data.id);
    return { path, token: slot.token as string };
  });

export const adminBlogVisualSources = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ visuals: z.array(z.string()).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    await adminDb(context as Ctx);
    const { blogVisualSchema } = await import('@/lib/site/blog-visuals');
    const visuals = data.visuals.map((source) => blogVisualSchema.parse({ id: crypto.randomUUID(), source, alt: 'Preview', caption: '', afterHeading: '', width: 1, height: 1 }));
    const { resolveBlogVisuals } = await import('@/lib/site/blog-visuals.server');
    return resolveBlogVisuals(visuals);
  });

export const adminBlogReelExamples = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await adminDb(context as Ctx);
    const { publicClient } = await import('@/lib/site/reels.server');
    const { data, error } = await publicClient().from('site_reels').select('id,brand,title,display_title,format').eq('published', true).order('sort_order').limit(50);
    if (error) throw new Error("Couldn't load published reel examples.");
    return data ?? [];
  });
