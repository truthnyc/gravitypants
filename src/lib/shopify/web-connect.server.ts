// Saving a website "Connect your store" approval. The address the owner typed only starts OAuth:
// Shopify always answers with the store's permanent myshopify domain, so the saved connection is
// keyed by what Shopify reports (Shop GID + myshopifyDomain), never by the typed name.
import { isShopDomain } from "./shopify.server";

export const SHOP_IDENTITY_QUERY = `query ShopIdentity { shop { id myshopifyDomain primaryDomain { host } name } }`;
export type ShopIdentityData = { shop?: { id?: string | null; myshopifyDomain?: string | null; primaryDomain?: { host?: string | null } | null; name?: string | null } | null };
export type ShopIdentity = { gid: string; domain: string; displayHost: string | null; name: string | null };

const GID_RE = /^gid:\/\/shopify\/Shop\/\d+$/;
const HOST_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/** Reads the store's own identity from Shopify's answer; throws when it is not a real store. */
export function shopIdentity(d: ShopIdentityData): ShopIdentity {
  const gid = d.shop?.id ?? "";
  const domain = (d.shop?.myshopifyDomain ?? "").toLowerCase();
  if (!GID_RE.test(gid) || !isShopDomain(domain)) throw new Error("Shopify did not return a valid store identity");
  const host = (d.shop?.primaryDomain?.host ?? "").toLowerCase();
  return { gid, domain, displayHost: HOST_RE.test(host) ? host : null, name: d.shop?.name?.trim() || null };
}

export type ConnectionFields = Record<string, unknown>;
/** The few database steps the save needs, so the rule can be tested without a database. */
export type ConnectionStore = {
  findByDomain(domain: string): Promise<{ id: string } | null>;
  findByGid(gid: string): Promise<{ id: string } | null>;
  /** Frees the workspace from any other store (one store per website workspace). */
  unlinkOthers(workspaceId: string, keepId: string | null): Promise<void>;
  update(id: string, fields: ConnectionFields): Promise<void>;
  insert(fields: ConnectionFields): Promise<void>;
};

/** Updates the store's existing connection when Shopify's store ID or permanent domain is already saved; otherwise creates it. */
export async function saveWebConnection(store: ConnectionStore, workspaceId: string, id: ShopIdentity, tokens: ConnectionFields) {
  const existing = (await store.findByDomain(id.domain)) ?? (await store.findByGid(id.gid));
  const fields = { ...tokens, shop_domain: id.domain, shop_gid: id.gid, shop_name: id.name, display_host: id.displayHost, uninstalled_at: null, web_workspace_id: workspaceId };
  await store.unlinkOthers(workspaceId, existing?.id ?? null);
  if (existing) await store.update(existing.id, fields);
  else await store.insert(fields);
  return existing ? ("updated" as const) : ("created" as const);
}
