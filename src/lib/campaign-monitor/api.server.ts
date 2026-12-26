import { providerProblem, type ClientOption, type ListOption } from "./draft";

const API = "https://api.createsend.com/api/v3.3";
export async function request<T>(key: string, path: string, body?: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { method: body ? "POST" : "GET",
      headers: { Authorization: `Basic ${btoa(`${key}:x`)}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(25000) });
  } catch { throw new Error("Couldn't reach Campaign Monitor."); }
  const text = await response.text();
  if (!response.ok) {
    // The credential is never included in logs or client responses.
    console.error("Campaign Monitor brand request failed", response.status, text.replaceAll(key, "[redacted]"));
    throw new Error(providerProblem(response.status));
  }
  try { return JSON.parse(text) as T; } catch { throw new Error("Campaign Monitor returned an unreadable answer."); }
}
export async function clients(key: string): Promise<ClientOption[]> {
  const rows = await request<{ ClientID: string; Name: string }[]>(key, "/clients.json");
  if (!Array.isArray(rows)) throw new Error("Campaign Monitor couldn't list your accounts.");
  return rows.filter((v) => /^[a-f0-9]{32}$/i.test(v.ClientID) && typeof v.Name === "string").map((v) => ({ id: v.ClientID, name: v.Name }));
}
export async function lists(key: string, clientId: string): Promise<ListOption[]> {
  const rows = await request<{ ListID: string; Name: string }[]>(key, `/clients/${clientId}/lists.json`);
  if (!Array.isArray(rows)) throw new Error("Campaign Monitor couldn't list your subscriber lists.");
  return rows.filter((v) => /^[a-f0-9]{32}$/i.test(v.ListID) && typeof v.Name === "string").map((v) => ({ id: v.ListID, name: v.Name }));
}
export function encryptionKey() {
  const key = process.env["CAMPAIGN_MONITOR_TOKEN_KEY"];
  if (!key) throw new Error("Campaign Monitor isn't set up yet.");
  return key;
}
export async function hashToken(token: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))), (v) => v.toString(16).padStart(2, "0")).join("");
}