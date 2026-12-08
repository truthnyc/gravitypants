// Server-only Meta Ads helpers: token encryption, signed state, Graph calls, signed_request.
import { META_API_VERSION, META_REDIRECT_URI, type MetaAssets } from "./meta";

const enc = new TextEncoder();
const GRAPH = `https://graph.facebook.com/${META_API_VERSION}`;

export type MetaPermission = { permission: string; status: string };
export type MetaHealth = { clientBusinessId: string | null; clientBusinessName: string | null; permissions: MetaPermission[] | null; checkedAt: string };

export class MetaStepError extends Error {
  constructor(readonly step: string, message: string) {
    super(message);
    this.name = "MetaStepError";
  }
}

export function decodeMetaTokenKey(raw: string) {
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error("META_TOKEN_ENCRYPTION_KEY must be exactly 64 hexadecimal characters (32 decoded bytes).");
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) bytes[i] = Number.parseInt(raw.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export function metaEnv() {
  const appId = process.env["META_APP_ID"];
  const secret = process.env["META_APP_SECRET"];
  const configId = process.env["META_CONFIG_ID"];
  const tokenKey = process.env["META_TOKEN_ENCRYPTION_KEY"];
  if (!appId || !secret || !configId || !tokenKey) return null;
  try {
    decodeMetaTokenKey(tokenKey);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "META_TOKEN_ENCRYPTION_KEY is invalid.");
    return null;
  }
  return { appId, secret, configId, tokenKey };
}

async function aesKey(raw: string, legacy = false) {
  // v1 hashed the configured text; v2 uses the required 32-byte decoded key directly.
  const key = legacy ? await crypto.subtle.digest("SHA-256", enc.encode(raw)) : decodeMetaTokenKey(raw);
  return crypto.subtle.importKey("raw", key, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const fromB64url = (s: string) => fromB64(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
const b64url = (s: string) => btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** AES-256-GCM, stored as "v2:<iv>:<ciphertext>"; v1 remains readable for existing connections. */
export async function encryptMetaToken(plain: string, keyRaw: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(keyRaw), enc.encode(plain)));
  return `v2:${toB64(iv)}:${toB64(ct)}`;
}
export async function decryptMetaToken(stored: string, keyRaw: string) {
  const [version = "v1", iv = "", ct = ""] = stored.split(":");
  if (version !== "v1" && version !== "v2") throw new Error("Unknown Meta token encryption version.");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, await aesKey(keyRaw, version === "v1"), fromB64(ct));
  return new TextDecoder().decode(pt);
}

async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.reduce((d, x, i) => d | (x ^ (b[i] ?? 0)), 0) === 0;

/** HMAC-SHA256 of the access token keyed by the app secret, sent with every Graph call. */
export async function appSecretProof(token: string, secret: string) {
  return [...(await hmac(secret, token))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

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

export type MetaProviderError = {
  message?: string;
  type?: string;
  code?: number;
  error_subcode?: number;
  error_user_title?: string;
  error_user_msg?: string;
  is_transient?: boolean;
  fbtrace_id?: string;
};

/** Keep provider diagnostics, but never echo a response's token or other unexpected fields. */
export function providerError(body: string): MetaProviderError {
  try {
    const parsed = JSON.parse(body) as { error?: MetaProviderError };
    const e = parsed.error ?? {};
    return {
      ...(e.message ? { message: e.message.slice(0, 500) } : {}),
      ...(e.type ? { type: e.type } : {}),
      ...(typeof e.code === "number" ? { code: e.code } : {}),
      ...(typeof e.error_subcode === "number" ? { error_subcode: e.error_subcode } : {}),
      ...(e.error_user_title ? { error_user_title: e.error_user_title.slice(0, 200) } : {}),
      ...(e.error_user_msg ? { error_user_msg: e.error_user_msg.slice(0, 500) } : {}),
      ...(typeof e.is_transient === "boolean" ? { is_transient: e.is_transient } : {}),
      ...(e.fbtrace_id ? { fbtrace_id: e.fbtrace_id } : {}),
    };
  } catch {
    return { message: "Meta returned an unreadable error response." };
  }
}

export async function graphResponse(res: Response, step: string): Promise<Response> {
  if (!res.ok) {
    const error = providerError(await res.text());
    console.error(`Meta ${step} failed`, JSON.stringify({ httpStatus: res.status, error }));
    throw new MetaStepError(step, `Meta request failed (${res.status})`);
  }
  return res;
}

async function graph<T>(path: string, token: string, params: Record<string, string> = {}, step = path): Promise<T> {
  const url = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token);
  const secret = process.env["META_APP_SECRET"];
  if (secret) url.searchParams.set("appsecret_proof", await appSecretProof(token, secret));
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  } catch {
    console.error(`Meta ${step} request could not reach Meta.`);
    throw new MetaStepError(step, "Meta could not be reached");
  }
  await graphResponse(res, step);
  try {
    return (await res.json()) as T;
  } catch {
    console.error(`Meta ${step} returned invalid JSON.`);
    throw new MetaStepError(step, "Meta returned invalid JSON");
  }
}

export async function exchangeMetaCode(code: string, env: { appId: string; secret: string }) {
  // The exact same constant is used by metaDialogUrl; credentials stay out of the request address.
  const body = new URLSearchParams({ client_id: env.appId, client_secret: env.secret, redirect_uri: META_REDIRECT_URI, code });
  let res: Response;
  try {
    res = await fetch(`${GRAPH}/oauth/access_token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    console.error("Meta token_exchange request could not reach Meta.");
    throw new MetaStepError("token_exchange", "Meta code exchange could not be reached");
  }
  await graphResponse(res, "token_exchange");
  const j = (await res.json().catch(() => null)) as { access_token?: string } | null;
  if (!j?.access_token) {
    console.error("Meta token_exchange returned no access token.");
    throw new MetaStepError("token_exchange", "Meta returned no token");
  }
  return j.access_token;
}

type List<T> = { data?: T[] };

/** Optional BISU details: failures are logged and retried by a later health check. */
export async function checkMetaHealth(token: string): Promise<MetaHealth> {
  const [business, permissions] = await Promise.all([
    graph<{ client_business_id?: string }>("/me", token, { fields: "client_business_id" }, "client_business_id").catch(() => null),
    graph<List<MetaPermission>>("/me/permissions", token, {}, "permissions").catch(() => null),
  ]);
  const named = business?.client_business_id ? await graph<{ name?: string }>(`/${business.client_business_id}`, token, { fields: "name" }, "client_business_name").catch(() => null) : null;
  return {
    clientBusinessName: named?.name ?? null,
    clientBusinessId: business?.client_business_id ?? null,
    permissions: permissions?.data ?? null,
    checkedAt: new Date().toISOString(),
  };
}

/** Reads the assets the brand shared in the Meta dialog. Optional lookups never block connection. */
export async function discoverAssets(token: string): Promise<{ me: { id: string; name?: string }; assets: MetaAssets; health: MetaHealth }> {
  const me = await graph<{ id: string; name?: string }>("/me", token, { fields: "id,name" }, "identity");
  const [acc, pages, health] = await Promise.all([
    graph<List<{ id: string; name: string; currency?: string; business?: { name?: string }; account_status?: number }>>("/me/adaccounts", token, { fields: "id,name,currency,account_status,business{name}", limit: "100" }, "ad_accounts").catch(() => ({ data: [] })),
    graph<List<{ id: string; name: string; instagram_business_account?: { id: string; username?: string } }>>("/me/accounts", token, { fields: "id,name,instagram_business_account{id,username}", limit: "100" }, "pages").catch(() => ({ data: [] })),
    checkMetaHealth(token),
  ]);
  const adAccounts = (acc.data ?? []).map((a) => ({ id: a.id, name: a.name, ...(a.currency ? { currency: a.currency } : {}), ...(a.business?.name ? { businessName: a.business.name } : {}), ...(a.account_status != null ? { status: a.account_status } : {}) }));
  const pixels: MetaAssets["pixels"] = [];
  for (const a of adAccounts.slice(0, 10)) {
    const px = await graph<List<{ id: string; name: string }>>(`/${a.id}/adspixels`, token, { fields: "id,name" }, "pixels").catch(() => ({ data: [] }));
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
    health,
  };
}
