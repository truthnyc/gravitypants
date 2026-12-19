// Server-only Google Ads helpers: sign-in state, token exchange and refresh, account discovery, video upload and asset calls.
import { decryptMetaToken as decryptToken, encryptMetaToken as encryptToken } from "@/lib/meta/meta.server";
import { GOOGLE_ADS_API_VERSION, GOOGLE_ADS_REDIRECT_URI, GOOGLE_ADS_SCOPE, chunkSize, mergeAccounts, type GoogleAdsAccount } from "./google-ads";
import type { GoogleAdsErrorInfo } from "./errors";

const enc = new TextEncoder();
const API = `https://googleads.googleapis.com/${GOOGLE_ADS_API_VERSION}`;
const UPLOAD = `https://googleads.googleapis.com/resumable/upload/${GOOGLE_ADS_API_VERSION}`;
const TOKEN_URL = "https://oauth2.googleapis.com/token";

/** A failed Google call. `info` is safe to store; it never holds a token. */
export class GoogleAdsError extends Error {
  constructor(readonly step: string, readonly info: GoogleAdsErrorInfo) {
    super(`Google Ads ${step} failed`);
    this.name = "GoogleAdsError";
  }
}

export function googleAdsEnv() {
  const clientId = process.env["GOOGLE_ADS_CLIENT_ID"];
  const secret = process.env["GOOGLE_ADS_CLIENT_SECRET"];
  const tokenKey = process.env["GOOGLE_ADS_TOKEN_KEY"];
  if (!clientId || !secret || !tokenKey) return null;
  if (tokenKey.length < 32) {
    console.error("GOOGLE_ADS_TOKEN_KEY must be at least 32 characters.");
    return null;
  }
  // Only projects created before Google retired developer tokens still send one.
  const developerToken = process.env["GOOGLE_ADS_DEVELOPER_TOKEN"] ?? null;
  return { clientId, secret, tokenKey, developerToken };
}
export type GoogleAdsEnv = NonNullable<ReturnType<typeof googleAdsEnv>>;

/** The stored key is any long random text; its SHA-256 is the 32-byte AES key, written as the 64 hex characters the shared cipher takes. */
async function aesKeyHex(env: GoogleAdsEnv) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(env.tokenKey)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const encryptGoogleToken = async (plain: string, env: GoogleAdsEnv) => encryptToken(plain, await aesKeyHex(env));
export const decryptGoogleToken = async (stored: string, env: GoogleAdsEnv) => decryptToken(stored, await aesKeyHex(env));

const b64url = (b: Uint8Array | string) => btoa(typeof b === "string" ? b : String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const same = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.reduce((d, x, i) => d | (x ^ (b[i] ?? 0)), 0) === 0;

export type GoogleAdsState = { ws: string; uid: string; origin: string; exp: number };
export async function signGoogleAdsState(st: GoogleAdsState, secret: string) {
  const p = b64url(JSON.stringify(st));
  return `${p}.${b64url(await hmac(secret, `google-ads-state:${p}`))}`;
}
export async function verifyGoogleAdsState(token: string, secret: string, now = Date.now()): Promise<GoogleAdsState | null> {
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  try {
    if (!same(fromB64url(sig), await hmac(secret, `google-ads-state:${p}`))) return null;
    const st = JSON.parse(new TextDecoder().decode(fromB64url(p))) as GoogleAdsState;
    return st.exp > now ? st : null;
  } catch {
    return null;
  }
}

/** Reads Google's error shape without echoing anything else from the response. */
export function googleErrorInfo(status: number, body: string): GoogleAdsErrorInfo {
  try {
    const j = JSON.parse(body) as { error?: string | { message?: string; status?: string; details?: { errors?: { errorCode?: Record<string, string>; message?: string }[] }[] }; error_description?: string };
    if (typeof j.error === "string") return { status, code: j.error.toUpperCase(), ...(j.error_description ? { message: j.error_description.slice(0, 500) } : {}) };
    const first = j.error?.details?.flatMap((d) => d.errors ?? [])[0];
    const code = (first?.errorCode ? Object.values(first.errorCode)[0] : undefined) ?? j.error?.status;
    const message = first?.message ?? j.error?.message;
    return { status, ...(code ? { code } : {}), ...(message ? { message: message.slice(0, 500) } : {}) };
  } catch {
    return { status, message: "Google returned an unreadable response." };
  }
}

async function call(step: string, url: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
  } catch {
    console.error(`Google Ads ${step} could not reach Google.`);
    throw new GoogleAdsError(step, { message: "Google could not be reached." });
  }
  if (!res.ok) {
    const info = googleErrorInfo(res.status, await res.text());
    console.error(`Google Ads ${step} failed`, JSON.stringify(info));
    throw new GoogleAdsError(step, info);
  }
  return res;
}

async function tokenRequest(step: string, params: Record<string, string>) {
  const res = await call(step, TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString() });
  return (await res.json()) as { access_token?: string; refresh_token?: string; scope?: string; id_token?: string };
}

/** Exchanges the sign-in code. Credentials go in the request body, never in an address. */
export async function exchangeGoogleCode(code: string, env: GoogleAdsEnv) {
  const j = await tokenRequest("token_exchange", { code, client_id: env.clientId, client_secret: env.secret, redirect_uri: GOOGLE_ADS_REDIRECT_URI, grant_type: "authorization_code" });
  if (!j.access_token) throw new GoogleAdsError("token_exchange", { message: "Google returned no access." });
  let email: string | null = null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(fromB64url((j.id_token ?? "").split(".")[1] ?? ""))) as { email?: string };
    email = payload.email ?? null;
  } catch { /* the email is only a label */ }
  return { accessToken: j.access_token, refreshToken: j.refresh_token ?? null, hasAdsScope: (j.scope ?? "").split(" ").includes(GOOGLE_ADS_SCOPE), email };
}

export async function refreshGoogleAccess(refreshToken: string, env: GoogleAdsEnv) {
  const j = await tokenRequest("refresh", { refresh_token: refreshToken, client_id: env.clientId, client_secret: env.secret, grant_type: "refresh_token" });
  if (!j.access_token) throw new GoogleAdsError("refresh", { code: "INVALID_GRANT" });
  return j.access_token;
}

export async function revokeGoogleToken(refreshToken: string) {
  await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refreshToken }).toString(), signal: AbortSignal.timeout(10_000) }).catch(() => null);
}

export type GoogleAdsAccess = { accessToken: string; customerId: string; loginCustomerId: string | null; env: GoogleAdsEnv };
function headers(a: { accessToken: string; loginCustomerId?: string | null; env: GoogleAdsEnv }, extra: Record<string, string> = {}) {
  return {
    authorization: `Bearer ${a.accessToken}`,
    ...(a.env.developerToken ? { "developer-token": a.env.developerToken } : {}),
    ...(a.loginCustomerId ? { "login-customer-id": a.loginCustomerId } : {}),
    ...extra,
  };
}

async function search<T>(step: string, a: { accessToken: string; loginCustomerId?: string | null; env: GoogleAdsEnv }, customerId: string, query: string): Promise<T[]> {
  const res = await call(step, `${API}/customers/${customerId}/googleAds:search`, { method: "POST", headers: headers(a, { "content-type": "application/json" }), body: JSON.stringify({ query }) });
  return ((await res.json()) as { results?: T[] }).results ?? [];
}

/** Complete, bounded reporting reads. Never return partial totals after a failed or oversized page. */
export async function searchGoogleAdsReport<T>(a: GoogleAdsAccess, query: string): Promise<T[]> {
  const rows: T[] = [];
  let pageToken: string | undefined;
  let pages = 0;
  do {
    const res = await call("report", `${API}/customers/${a.customerId}/googleAds:search`, { method: "POST", headers: headers(a, { "content-type": "application/json" }), body: JSON.stringify({ query, ...(pageToken ? { pageToken } : {}) }) });
    const page = await res.json() as { results?: T[]; nextPageToken?: string };
    rows.push(...(page.results ?? []));
    pageToken = page.nextPageToken;
    if (++pages > 10 || rows.length > 50_000) throw new GoogleAdsError("report", { message: "This report is too large. Choose a shorter date range." });
  } while (pageToken);
  return rows;
}

/** One atomic write of several linked changes. Only the error shape is ever logged, never the request. */
export async function mutateGoogleAds(a: GoogleAdsAccess, step: string, mutateOperations: unknown[]) {
  const res = await call(step, `${API}/customers/${a.customerId}/googleAds:mutate`, { method: "POST", headers: headers(a, { "content-type": "application/json" }), body: JSON.stringify({ mutateOperations }) });
  return ((await res.json()) as { mutateOperationResponses?: Record<string, { resourceName?: string } | undefined>[] }).mutateOperationResponses ?? [];
}

type ClientRow = { customerClient?: { id?: string; descriptiveName?: string; manager?: boolean; currencyCode?: string; timeZone?: string; level?: string | number; status?: string } };
/** Maps one reachable customer's client list to choosable ad accounts. Managers are never ad accounts themselves. */
export function accountsFromClients(rootId: string, rows: ClientRow[]): GoogleAdsAccount[] {
  const root = rows.map((r) => r.customerClient).find((c) => String(c?.id) === rootId);
  const viaManager = root?.manager === true;
  return rows.flatMap((r) => {
    const c = r.customerClient;
    if (!c?.id || c.manager === true) return [];
    if (c.status && c.status !== "ENABLED") return [];
    const id = String(c.id);
    if (!viaManager && id !== rootId) return [];
    return [{
      id, name: c.descriptiveName?.trim() || `Account ${id}`,
      ...(c.currencyCode ? { currency: c.currencyCode } : {}), ...(c.timeZone ? { timeZone: c.timeZone } : {}),
      ...(viaManager ? { managerId: rootId, ...(root?.descriptiveName ? { managerName: root.descriptiveName } : {}) } : {}),
    }];
  });
}

/** Every ad account this Google sign-in can reach, directly or through one of its manager accounts. */
export async function discoverGoogleAdsAccounts(accessToken: string, env: GoogleAdsEnv): Promise<GoogleAdsAccount[]> {
  const res = await call("discovery", `${API}/customers:listAccessibleCustomers`, { headers: headers({ accessToken, env }) });
  const ids = (((await res.json()) as { resourceNames?: string[] }).resourceNames ?? []).map((n) => n.split("/")[1] ?? "").filter(Boolean).slice(0, 20);
  const lists = await Promise.all(ids.map(async (id) => {
    // An account that is cancelled or not yet set up fails here; the others are still offered.
    const rows = await search<ClientRow>("discovery", { accessToken, loginCustomerId: id, env }, id,
      "SELECT customer_client.id, customer_client.descriptive_name, customer_client.manager, customer_client.currency_code, customer_client.time_zone, customer_client.level, customer_client.status FROM customer_client WHERE customer_client.level <= 1 LIMIT 500").catch(() => [] as ClientRow[]);
    return accountsFromClients(id, rows);
  }));
  return mergeAccounts(lists);
}

/** Opens a resumable upload, always unlisted: to the brand's own channel when one is chosen, otherwise the Google-managed channel of the ad account. */
export async function startVideoUpload(a: GoogleAdsAccess, o: { title: string; bytes: number; channelId?: string | null }) {
  const res = await call("upload_start", `${UPLOAD}/customers/${a.customerId}/youTubeVideoUploads:create`, {
    method: "POST",
    headers: headers(a, { "content-type": "application/json", "x-goog-upload-protocol": "resumable", "x-goog-upload-command": "start", "x-goog-upload-header-content-length": String(o.bytes), "x-goog-upload-header-content-type": "video/mp4" }),
    body: JSON.stringify({ customer_id: a.customerId, you_tube_video_upload: { video_title: o.title, video_privacy: "UNLISTED", ...(o.channelId ? { channel_id: o.channelId } : {}) } }),
  });
  const url = res.headers.get("x-goog-upload-url");
  if (!url) throw new GoogleAdsError("upload_start", { message: "Google returned no upload address." });
  return { url, chunk: chunkSize(Number(res.headers.get("x-goog-upload-chunk-granularity") ?? 0)) };
}

/** How much of an interrupted upload Google already has; null when the session is gone. */
export async function uploadedBytes(a: GoogleAdsAccess, url: string): Promise<number | null> {
  try {
    const res = await call("upload_query", url, { method: "POST", headers: { authorization: `Bearer ${a.accessToken}`, "x-goog-upload-command": "query" } });
    if (res.headers.get("x-goog-upload-status") !== "active") return null;
    const n = Number(res.headers.get("x-goog-upload-size-received"));
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

const UPLOAD_NAME = /customers\/\d+\/youTubeVideoUploads\/[\w-]+/;
/** Sends the file from `offset` in bounded pieces, reading each piece from storage with a range request. Returns the upload's resource name. */
export async function uploadVideoBytes(a: GoogleAdsAccess, o: { url: string; chunk: number; sourceUrl: string; bytes: number; offset: number }): Promise<string> {
  let offset = o.offset;
  for (;;) {
    const end = Math.min(o.bytes, offset + o.chunk);
    const last = end >= o.bytes;
    const part = await fetch(o.sourceUrl, { headers: { range: `bytes=${offset}-${end - 1}` }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (!part || (part.status !== 206 && !(part.status === 200 && offset === 0 && last))) throw new GoogleAdsError("upload_read", { message: "The exported file could not be read." });
    const body = await part.arrayBuffer();
    if (body.byteLength !== end - offset) throw new GoogleAdsError("upload_read", { message: "The exported file could not be read completely." });
    const res = await call("upload", o.url, { method: "PUT", headers: { authorization: `Bearer ${a.accessToken}`, "x-goog-upload-offset": String(offset), "x-goog-upload-command": last ? "upload, finalize" : "upload" }, body });
    if (last) {
      const name = (await res.text()).match(UPLOAD_NAME)?.[0];
      if (!name) throw new GoogleAdsError("upload", { message: "Google finished the upload without naming it." });
      return name;
    }
    offset = end;
  }
}

/** Processing state of an uploaded video; `videoId` appears once YouTube has finished. */
export async function readVideoUpload(a: GoogleAdsAccess, resource: string): Promise<{ state: string; videoId: string | null }> {
  if (!UPLOAD_NAME.test(resource)) throw new GoogleAdsError("upload_status", { message: "Unknown upload." });
  const rows = await search<{ youTubeVideoUpload?: { state?: string; videoId?: string } }>("upload_status", a, a.customerId,
    `SELECT you_tube_video_upload.resource_name, you_tube_video_upload.state, you_tube_video_upload.video_id FROM you_tube_video_upload WHERE you_tube_video_upload.resource_name = '${resource}'`);
  const u = rows[0]?.youTubeVideoUpload;
  return { state: u?.state ?? "PENDING", videoId: u?.videoId || null };
}

/** Saves the processed video as a reusable asset in the ad account. Creating the same video twice returns the same asset. */
export async function createVideoAsset(a: GoogleAdsAccess, videoId: string): Promise<string> {
  const res = await call("asset", `${API}/customers/${a.customerId}/assets:mutate`, {
    method: "POST", headers: headers(a, { "content-type": "application/json" }),
    body: JSON.stringify({ operations: [{ create: { type: "YOUTUBE_VIDEO", youtubeVideoAsset: { youtubeVideoId: videoId } } }] }),
  });
  const name = ((await res.json()) as { results?: { resourceName?: string }[] }).results?.[0]?.resourceName;
  if (!name) throw new GoogleAdsError("asset", { message: "Google saved no asset." });
  return name;
}
