import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { claimPath, emailMatches, embedSnippet, productsToSend, sizeFromName } from "./reel-claim";

// An invited brand copies its approved preview reel into its own workspace, then sends it to
// its own Shopify products or downloads/embeds it. The copy is a finished file, so no export
// runs and nothing counts against the brand's plan. The editorial original is never changed.

const tokenRe = /^[a-f0-9]{24,128}$/;

async function assertMember(sb: { rpc: (fn: "is_workspace_member", a: { _ws: string }) => PromiseLike<{ data: boolean | null }> }, ws: string) {
  const { data } = await sb.rpc("is_workspace_member", { _ws: ws });
  if (!data) throw new Error("You don't have access to this workspace.");
}

export const claimInvitedReel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ token: z.string().regex(tokenRe), workspaceId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<{ ok: true; id: string } | { ok: false; error: string }> => {
    await assertMember(context.supabase, data.workspaceId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: inv } = await supabaseAdmin.from("brand_outreach").select("id,brand,sent_to,preview_path,applied_at").eq("invite_token", data.token).maybeSingle();
    if (!inv || !inv.applied_at) return { ok: false, error: "Approve your reel on the invite page first." };
    if (!inv.preview_path) return { ok: false, error: "This invite has no reel attached yet. Reply to our email and we'll add it." };
    const { data: req } = await supabaseAdmin.from("brand_requests").select("email").eq("outreach_id", inv.id).eq("status", "approved").limit(5); // Only staff-approved applications may add a second address; a visitor-typed email alone never qualifies.
    const email = typeof context.claims?.email === "string" ? context.claims.email : null;
    if (!emailMatches(email, [inv.sent_to, ...(req ?? []).map((r) => r.email)])) return { ok: false, error: "Sign in with the email address the invitation was sent to." };

    const { data: existing } = await supabaseAdmin.from("brand_reel_claims").select("id,workspace_id").eq("outreach_id", inv.id).maybeSingle();
    if (existing) {
      const { data: mine } = await context.supabase.from("brand_reel_claims").select("id").eq("id", existing.id).maybeSingle();
      return mine ? { ok: true, id: existing.id } : { ok: false, error: "This reel was already added to another account. Contact help@gravitypants.com." };
    }
    const path = claimPath(data.workspaceId, inv.id, inv.preview_path);
    const { data: file } = await supabaseAdmin.storage.from("outreach-previews").download(inv.preview_path);
    if (!file) return { ok: false, error: "We couldn't find the reel file. Reply to our email and we'll send it again." };
    const { error: upErr } = await supabaseAdmin.storage.from("media").upload(path, file, { upsert: true, contentType: /\.mp4$/i.test(path) ? "video/mp4" : "image/gif" });
    if (upErr) return { ok: false, error: "We couldn't copy the reel. Try again." };
    const size = sizeFromName(inv.preview_path);
    await supabaseAdmin.from("brand_reel_claims").upsert(
      { outreach_id: inv.id, workspace_id: data.workspaceId, user_id: context.userId, brand: inv.brand, file_path: path, format: `${size.w}x${size.h}` },
      { onConflict: "outreach_id", ignoreDuplicates: true },
    );
    const { data: row } = await supabaseAdmin.from("brand_reel_claims").select("id,workspace_id").eq("outreach_id", inv.id).single();
    if (!row || row.workspace_id !== data.workspaceId) return { ok: false, error: "This reel was already added to another account." };
    return { ok: true, id: row.id };
  });

export type ClaimView = {
  id: string; workspaceId: string; brand: string; kind: "mp4" | "gif"; url: string | null; downloadUrl: string | null;
  size: { w: number; h: number }; shop: string | null; configured: boolean;
  products: { id: string; title: string | null; status: "added" | "failed"; error: string | null }[];
  embed: string | null;
};

export const getClaim = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<ClaimView | null> => {
    const sb = context.supabase;
    const { data: c } = await sb.from("brand_reel_claims").select("id,workspace_id,brand,file_path,format,outreach_id").eq("id", data.id).maybeSingle();
    if (!c) return null;
    const kind = /\.mp4$/i.test(c.file_path) ? "mp4" : "gif";
    const safeName = `${c.brand.replace(/[^\w -]+/g, "").trim() || "reel"}.${kind}`;
    const [{ data: view }, { data: dl }, { data: media }] = await Promise.all([
      sb.storage.from("media").createSignedUrl(c.file_path, 300),
      sb.storage.from("media").createSignedUrl(c.file_path, 300, { download: safeName }),
      sb.from("claim_product_media").select("product_id,product_title,status,error").eq("claim_id", c.id).order("updated_at", { ascending: false }).limit(50),
    ]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: shop } = await supabaseAdmin.from("shopify_shops").select("shop_domain").eq("web_workspace_id", c.workspace_id).is("uninstalled_at", null).maybeSingle();
    // Embed: the public Aimanté reel for this brand, once one is live.
    let embed: string | null = null;
    const { data: req } = await supabaseAdmin.from("brand_requests").select("created_brand_id").eq("outreach_id", c.outreach_id).not("created_brand_id", "is", null).limit(1).maybeSingle();
    if (req?.created_brand_id) {
      const { data: live } = await supabaseAdmin.from("directory_reels").select("id").eq("brand_id", req.created_brand_id).eq("status", "live").order("published_at", { ascending: false }).limit(1).maybeSingle();
      if (live) embed = embedSnippet("https://aimante.co", live.id, sizeFromName(c.format ?? ""), `${c.brand} on Aimanté`);
    }
    return {
      id: c.id, workspaceId: c.workspace_id, brand: c.brand, kind, url: view?.signedUrl ?? null, downloadUrl: dl?.signedUrl ?? null,
      size: sizeFromName(c.format ?? ""), shop: shop?.shop_domain ?? null,
      configured: Boolean(process.env["SHOPIFY_API_KEY"] && process.env["SHOPIFY_API_SECRET"]),
      products: (media ?? []).map((m) => ({ id: m.product_id, title: m.product_title, status: m.status as "added" | "failed", error: m.error })),
      embed,
    };
  });

export const sendClaimToShopify = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), productIds: z.array(z.string().regex(/^gid:\/\/shopify\/Product\/\d+$/)).min(1).max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const { data: c } = await sb.from("brand_reel_claims").select("id,workspace_id,brand,file_path").eq("id", data.id).maybeSingle();
    if (!c) return { ok: false as const, error: "That reel isn't in your account." };
    const { requireTeamChannels } = await import("@/lib/stillframe/channel-access.server");
    await requireTeamChannels(sb, c.workspace_id);
    try {
      const { shopFor } = await import("@/lib/stillframe/brand-home.functions");
      const { shop, token, admin } = await shopFor(c.workspace_id);
      const { adminGraphql } = await import("@/lib/shopify/shopify.server");
      // Only products that really belong to this brand's own connected store.
      const found = await adminGraphql<{ nodes: ({ id: string; title: string } | null)[] }>(shop, token, `query N($ids: [ID!]!) { nodes(ids: $ids) { ... on Product { id title } } }`, { ids: data.productIds });
      const titles = new Map((found.nodes ?? []).filter((n): n is { id: string; title: string } => !!n?.id).map((n) => [n.id, n.title]));
      const { data: done } = await sb.from("claim_product_media").select("product_id").eq("claim_id", c.id).eq("status", "added");
      const { send, rejected } = productsToSend(data.productIds, [...titles.keys()], (done ?? []).map((d) => d.product_id));
      if (!send.length) return { ok: true as const, added: 0, failed: 0, skipped: data.productIds.length - rejected.length, rejected: rejected.length };
      const { data: blob } = await admin.storage.from("media").download(c.file_path);
      if (!blob) return { ok: false as const, error: "The reel file couldn't be found." };
      const filename = `${c.brand.replace(/[^\w -]+/g, "").trim() || "reel"}.${/\.mp4$/i.test(c.file_path) ? "mp4" : "gif"}`;
      if (/\.gif$/i.test(filename) && blob.size > 20 * 1024 * 1024) return { ok: false as const, error: "This GIF is over Shopify's 20 MB image limit." };
      const { addMediaToProducts } = await import("@/lib/shopify/product-media.server");
      const r = await addMediaToProducts(shop, token, blob, filename, send, `${c.brand} reel`);
      const now = new Date().toISOString();
      await admin.from("claim_product_media").upsert(send.map((pid) => {
        const i = r.failedIds.indexOf(pid);
        return { claim_id: c.id, workspace_id: c.workspace_id, product_id: pid, product_title: titles.get(pid) ?? null, status: i >= 0 ? "failed" : "added", error: i >= 0 ? (r.failed[i] ?? "Failed").slice(0, 300) : null, updated_at: now };
      }), { onConflict: "claim_id,product_id" });
      return { ok: true as const, added: r.added, failed: r.failedIds.length, skipped: data.productIds.length - send.length - rejected.length, rejected: rejected.length };
    } catch (e) {
      console.error("claim send to shopify", e);
      const m = e instanceof Error ? e.message : "";
      return { ok: false as const, error: /Connect|expired|set up/.test(m) ? m : "Shopify couldn't take this file. Try again." };
    }
  });
