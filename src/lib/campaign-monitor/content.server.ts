import { hashToken } from "./api.server";
type Content = { html: string; token_hash: string | null; expires_at: string; status: string };
export async function serveDraftContent(request: Request, id: string, lookup: (id: string, hash: string) => Promise<Content | null>) {
  const headers = { "Cache-Control": "no-store, no-transform", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'" };
  const unavailable = () => new Response("Not found", { status: 404, headers });
  const token = new URL(request.url).searchParams.get("token");
  if (!/^[a-f0-9-]{36}$/i.test(id) || !token || !/^[a-f0-9]{64}$/i.test(token)) return unavailable();
  const hash = await hashToken(token);
  const row = await lookup(id, hash);
  if (!row || row.token_hash !== hash || !Number.isFinite(Date.parse(row.expires_at)) || Date.parse(row.expires_at) <= Date.now() || !["creating", "created"].includes(row.status)) return unavailable();
  return new Response(row.html, { headers: { ...headers, "Content-Type": "text/plain; charset=utf-8", "Content-Disposition": "attachment; filename=draft.html" } });
}