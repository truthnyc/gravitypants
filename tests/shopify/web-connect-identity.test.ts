import { describe, expect, it } from "vitest";
import { isShopDomain, normalizeShop, shopifyAuthorizeUrl } from "@/lib/shopify/shopify.server";
import { saveWebConnection, shopIdentity, type ConnectionFields, type ConnectionStore } from "@/lib/shopify/web-connect.server";

const WS = "ws-1";
// What Shopify reports for the store, whichever name the owner typed.
const SHOPIFY_ANSWER = { shop: { id: "gid://shopify/Shop/101530566975", myshopifyDomain: "k1bbfd-yx.myshopify.com", primaryDomain: { host: "gravitypants.com" }, name: "Gravity Pants" } };

type Row = ConnectionFields & { id: string };
function memoryStore(rows: Row[]): ConnectionStore {
  return {
    findByDomain: async (d) => rows.find((r) => r["shop_domain"] === d) ?? null,
    findByGid: async (g) => rows.find((r) => r["shop_gid"] === g) ?? null,
    unlinkOthers: async (ws, keep) => { for (const r of rows) if (r["web_workspace_id"] === ws && r.id !== keep) r["web_workspace_id"] = null; },
    update: async (id, f) => { Object.assign(rows.find((r) => r.id === id) ?? {}, f); },
    insert: async (f) => { rows.push({ id: `row-${rows.length + 1}`, ...f }); },
  };
}
/** Start with the typed name, then save what Shopify sends back — as the callback does. */
async function connect(rows: Row[], typed: string) {
  const start = normalizeShop(typed);
  expect(start).not.toBeNull();
  expect(new URL(shopifyAuthorizeUrl(start ?? "", "key", "s")).host).toBe(start);
  const callbackShop = SHOPIFY_ANSWER.shop.myshopifyDomain; // always the permanent domain
  expect(isShopDomain(callbackShop)).toBe(true);
  return saveWebConnection(memoryStore(rows), WS, shopIdentity(SHOPIFY_ANSWER), { access_token: `token-for-${typed}` });
}

describe("connecting a store by its branded or permanent name", () => {
  it("cleans up what the owner types", () => {
    expect(normalizeShop("  HTTPS://GravityPants.myshopify.com/admin/settings?x=1 ")).toBe("gravitypants.myshopify.com");
    expect(normalizeShop("gravitypants")).toBe("gravitypants.myshopify.com");
    expect(normalizeShop("k1bbfd-yx.myshopify.com")).toBe("k1bbfd-yx.myshopify.com");
  });
  it("saves one connection whichever name was typed", async () => {
    const rows: Row[] = [];
    expect(await connect(rows, "gravitypants.myshopify.com")).toBe("created");
    expect(await connect(rows, "k1bbfd-yx.myshopify.com")).toBe("updated");
    expect(await connect(rows, "gravitypants")).toBe("updated");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ shop_domain: "k1bbfd-yx.myshopify.com", shop_gid: "gid://shopify/Shop/101530566975", display_host: "gravitypants.com", web_workspace_id: WS, access_token: "token-for-gravitypants" });
  });
  it("updates a connection already saved under the same Shopify store ID", async () => {
    const rows: Row[] = [{ id: "old", shop_domain: "k1bbfd-yx.myshopify.com", shop_gid: "gid://shopify/Shop/101530566975", web_workspace_id: WS }];
    expect(await connect(rows, "gravitypants.myshopify.com")).toBe("updated");
    expect(rows.map((r) => r.id)).toEqual(["old"]);
  });
  it("saves the store name on connect and refreshes it on reconnect", async () => {
    const rows: Row[] = [];
    await connect(rows, "gravitypants.myshopify.com");
    expect(rows[0]?.["shop_name"]).toBe("Gravity Pants");
    await saveWebConnection(memoryStore(rows), WS, shopIdentity({ shop: { ...SHOPIFY_ANSWER.shop, name: "  Gravity Pants Store  " } }), {});
    expect(rows).toHaveLength(1);
    expect(rows[0]?.["shop_name"]).toBe("Gravity Pants Store");
  });
  it("keeps one store per workspace when a different store connects", async () => {
    const rows: Row[] = [{ id: "other", shop_domain: "other.myshopify.com", shop_gid: "gid://shopify/Shop/1", web_workspace_id: WS }];
    await connect(rows, "gravitypants");
    expect(rows.filter((r) => r["web_workspace_id"] === WS).map((r) => r["shop_domain"])).toEqual(["k1bbfd-yx.myshopify.com"]);
  });
  it("refuses an identity that is not a Shopify store", () => {
    expect(() => shopIdentity({ shop: { id: "gid://shopify/Shop/1", myshopifyDomain: "evil.com" } })).toThrow();
    expect(() => shopIdentity({ shop: { id: "1", myshopifyDomain: "a.myshopify.com" } })).toThrow();
    expect(shopIdentity({ shop: { id: "gid://shopify/Shop/1", myshopifyDomain: "a.myshopify.com", primaryDomain: { host: "bad host/x" } } }).displayHost).toBeNull();
  });
});
