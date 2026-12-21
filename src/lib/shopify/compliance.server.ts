// Carries out Shopify compliance webhooks. Callers must have verified the webhook HMAC first.
import { complianceStep, type ComplianceStep, type WebhookTopic } from "./compliance";
import type { ShopifyAppId } from "./apps.server";
import { clearShopPlan } from "./app-pricing.server";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
type Payload = { shop_domain: string; shop_id?: string | null; data_request_id?: string | null; customer_id?: string | null };

const BUCKETS = ["media", "brand-assets"] as const;

async function removeTree(admin: Admin, bucket: string, prefix: string): Promise<void> {
  const store = admin.storage.from(bucket);
  for (;;) {
    const { data, error } = await store.list(prefix, { limit: 1000 });
    if (error) throw new Error(`Could not list ${bucket}/${prefix}: ${error.message}`);
    const files: string[] = [];
    for (const item of data ?? []) {
      const p = `${prefix}/${item.name}`;
      if (item.id) files.push(p);
      else await removeTree(admin, bucket, p);
    }
    if (!files.length) return;
    const { error: gone } = await store.remove(files);
    if (gone) throw new Error(`Could not remove files in ${bucket}/${prefix}: ${gone.message}`);
    if ((data ?? []).length < 1000) return;
  }
}

/** Removes everything kept for one store: its sign-in, and its own member-less space with reels and files.
 *  A linked website account (`web_workspace_id`) belongs to a person, not the store, and only loses the link. */
async function eraseShop(admin: Admin, shop: { id: string; workspace_id: string | null }) {
  const ws = shop.workspace_id;
  let ownSpace = false;
  if (ws) {
    const { count, error } = await admin.from("workspace_members").select("user_id", { count: "exact", head: true }).eq("workspace_id", ws);
    if (error) throw new Error(`Could not check the store space: ${error.message}`);
    ownSpace = (count ?? 0) === 0;
  }
  if (ws && ownSpace) {
    for (const bucket of BUCKETS) await removeTree(admin, bucket, ws);
    for (const table of ["projects", "assets", "brand_kit"] as const) {
      const { error } = await admin.from(table).delete().eq("workspace_id", ws);
      if (error) throw new Error(`Could not clear ${table}: ${error.message}`);
    }
  }
  const { error: rowError } = await admin.from("shopify_shops").delete().eq("id", shop.id);
  if (rowError) throw new Error(`Could not remove the store record: ${rowError.message}`);
  if (ws && ownSpace) {
    const { error } = await admin.from("workspaces").delete().eq("id", ws);
    if (error) throw new Error(`Could not remove the store space: ${error.message}`);
  }
}

/** Runs one verified webhook once (repeat deliveries with the same id are no-ops) and logs what was done. */
export async function runComplianceWebhook(admin: Admin, input: { webhookId: string; topic: WebhookTopic; app: ShopifyAppId; payload: Payload }): Promise<ComplianceStep | "duplicate"> {
  const { webhookId, topic, app, payload } = input;
  const { data: seen } = await admin.from("shopify_compliance_requests").select("id").eq("webhook_id", webhookId).maybeSingle();
  if (seen) return "duplicate";

  const { data: row, error } = await admin.from("shopify_shops").select("id, app, uninstalled_at, workspace_id").eq("shop_domain", payload.shop_domain).maybeSingle();
  if (error) throw new Error(`Could not read the store: ${error.message}`);
  const step = complianceStep(topic, app, row ? { app: row.app, uninstalledAt: row.uninstalled_at } : null);

  if (row && step.do === "mark_uninstalled") {
    const at = new Date().toISOString();
    const { error: e } = await admin.from("shopify_shops").update({ uninstalled_at: at, last_uninstalled_at: at }).eq("id", row.id).eq("app", app);
    if (e) throw new Error(`Could not mark the store uninstalled: ${e.message}`);
    // An App Store store's plan ends with the install: a reinstall starts from nothing. Staff-set plans (custom app) stay.
    if (app === "public") await clearShopPlan(admin, payload.shop_domain, row.workspace_id);
  }
  if (row && step.do === "erase") await eraseShop(admin, row);
  if (step.status === "held") console.error("shopify shop/redact held for review", payload.shop_domain);

  const { error: logError } = await admin.from("shopify_compliance_requests").insert({
    webhook_id: webhookId,
    topic,
    app,
    shop_domain: payload.shop_domain,
    shop_id: payload.shop_id ?? null,
    data_request_id: payload.data_request_id ?? null,
    customer_id: payload.customer_id ?? null,
    status: step.status,
    detail: step.detail,
  });
  // A second delivery racing this one hits the unique webhook id; the work is already done either way.
  if (logError && logError.code !== "23505") throw new Error(`Could not log the request: ${logError.message}`);
  return step;
}
