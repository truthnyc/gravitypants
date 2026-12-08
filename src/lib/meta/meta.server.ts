// Server-only Meta Ads helpers: token encryption, signed state, Graph calls, signed_request.
import { META_API_VERSION, type MetaAssets } from "./meta";

const enc = new TextEncoder();
const GRAPH = `https://graph.facebook.com/${META_API_VERSION}`;

export function metaEnv() {
  const appId = process.env["META_APP_ID"];
  const secret = process.env["META_APP_SECRET"];
  const configId = process.env["META_CONFIG_ID"];
  const tokenKey = process.env["META_TOKEN_ENCRYPTION_KEY"];
  if (!appId || !secret || !configId || !tokenKey) return null;
  return { appId, secret, configId, tokenKey };
}

async function aesKey(raw: string) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(raw));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const fromB64url = (s: string) => fromB64(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
const b64url = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** AES-256-GCM, stored as "v1:<iv>:<ciphertext>". */
export async function encryptMetaToken(plain: string, keyRaw: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(keyRaw), enc.encode(plain)));
  return `v1:${toB64(iv)}:${toB64(ct)}`;
}
export async function decryptMetaToken(stored: string, keyRaw: string) {
  const [, iv = "", ct = ""] = stored.split(":");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, await aesKey(keyRaw), fromB64(ct));
  return new TextDecoder().decode(pt);
}

async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.reduce((d, x, i) => d | (x ^ (b[i] ?? 0)), 0) === 0;

export type MetaState = { ws: string; uid: string; origin: string; exp: number };
export async function signMetaState(st: MetaState, secret: string) {
  const p = b64url(JSON.stringify(st));
  return `${p}.${toB64(await hmac(secret, `meta-state:${p}`)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
export async function verifyMetaState(token: string, secret: string, now = Date.now()): Promise<MetaState | null> {
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  if (!same(fromB64url(sig), await hmac(secret, `meta-state:${p}`))) return null;
  try {
    const st = JSON.parse(new TextDecoder().decode(fromB64url(p))) as MetaState;
    return st.exp > now ? st : null;
  } catch {
    return null;
  }
}

/** Verifies Meta's signed_request (deauthorize / data deletion). Returns the Meta user id. */
export async function parseSignedRequest(signed: string, secret: string): Promise<string | null> {
  const [sig, payload] = signed.split(".");
  if (!sig || !payload) return null;
  if (!same(fromB64url(sig), await hmac(secret, payload))) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as { algorithm?: string; user_id?: string };
    if ((data.algorithm ?? "").toUpperCase() !== "HMAC-SHA256" || !data.user_id) return null;
    return String(data.user_id);
  } catch {
    return null;
  }
}

async function graph<T>(path: string, token: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token);
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Meta Graph ${path} failed [${res.status}]: ${body.slice(0, 500)}`);
    throw new Error(`Meta request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function exchangeMetaCode(code: string, redirectUri: string, env: { appId: string; secret: string }) {
  // Credentials travel in the POST body so the app secret never appears in a request address.
  const body = new URLSearchParams({ client_id: env.appId, client_secret: env.secret, redirect_uri: redirectUri, code });
  const res = await fetch(`${GRAPH}/oauth/access_token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    console.error(`Meta code exchange failed [${res.status}]: ${(await res.text()).slice(0, 500)}`);
    throw new Error("Meta code exchange failed");
  }
  const j = (await res.json()) as { access_token?: string };
  if (!j.access_token) throw new Error("Meta returned no token");
  return j.access_token;
}

type List<T> = { data?: T[] };
/** Reads the assets the brand shared in the Meta dialog. */
export async function discoverAssets(token: string): Promise<{ me: { id: string; name?: string }; assets: MetaAssets }> {
  const me = await graph<{ id: string; name?: string }>("/me", token, { fields: "id,name" });
  const acc = await graph<List<{ id: string; name: string; currency?: string; account_status?: number }>>("/me/adaccounts", token, { fields: "id,name,currency,account_status", limit: "100" }).catch(() => ({ data: [] }));
  const pages = await graph<List<{ id: string; name: string; instagram_business_account?: { id: string; username?: string } }>>("/me/accounts", token, { fields: "id,name,instagram_business_account{id,username}", limit: "100" }).catch(() => ({ data: [] }));
  const adAccounts = (acc.data ?? []).map((a) => ({ id: a.id, name: a.name, ...(a.currency ? { currency: a.currency } : {}), ...(a.account_status != null ? { status: a.account_status } : {}) }));
  const pixels: MetaAssets["pixels"] = [];
  for (const a of adAccounts.slice(0, 10)) {
    const px = await graph<List<{ id: string; name: string }>>(`/${a.id}/adspixels`, token, { fields: "id,name" }).catch(() => ({ data: [] }));
    for (const p of px.data ?? []) pixels.push({ id: p.id, name: p.name, adAccountId: a.id });
  }
  return {
    me,
    assets: {
      adAccounts,
      pages: (pages.data ?? []).map((p) => ({ id: p.id, name: p.name })),
      instagram: (pages.data ?? []).flatMap((p) => (p.instagram_business_account ? [{ id: p.instagram_business_account.id, name: p.instagram_business_account.username ?? p.instagram_business_account.id, pageId: p.id }] : [])),
      pixels,
    },
  };
}
