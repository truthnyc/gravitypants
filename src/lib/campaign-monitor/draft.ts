import { z } from "zod";
import { campaignContentUrl } from "@/lib/stillframe/marketing-campaign";

export const workspaceInput = z.object({ workspaceId: z.string().uuid() });
const id = z.string().regex(/^[a-f0-9]{32}$/i);
const line = (max: number) => z.string().trim().min(1).max(max).refine((s) => !/[\r\n]/.test(s));
export const draftInput = workspaceInput.extend({
  projectId: z.string().uuid(), stamp: z.string().regex(/^[A-Za-z0-9T:.\-Z]{1,40}$/),
  name: z.string().regex(/^[^/\\]{1,200}\.gif$/i).refine((s) => !s.includes("..")),
  clientId: id, listId: id, subject: line(200), fromName: line(100),
  fromEmail: z.string().trim().email().max(254), replyTo: z.string().trim().email().max(254),
  body: z.string().trim().max(5000), imageAlt: line(300),
  mailingAddress: z.string().trim().min(1).max(500),
});
export type DraftInput = z.infer<typeof draftInput>;
export const draftApprovalInput = workspaceInput.extend({ draftId: z.string().uuid(), approved: z.literal(true), shareContent: z.literal(true) });
export type ClientOption = { id: string; name: string };
export type ListOption = { id: string; name: string };
export type DraftReview = { id: string; input: DraftInput; clientName: string; listName: string; imageUrl: string; expiresAt: string };
export type DraftReceipt = { id: string; fileName: string; subject: string; clientName: string; listName: string; status: string; campaignId: string | null; createdAt: string };

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export function draftHtml(input: DraftInput, imageUrl: string) {
  const v = draftInput.parse(input);
  const image = new URL(imageUrl);
  if (image.protocol !== "https:" || image.username || image.password) throw new Error("Invalid GIF URL.");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(v.subject)}</title></head><body>${v.body.split(/\n\s*\n/).filter(Boolean).map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("")}<p><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(v.imageAlt)}" width="600" style="max-width:100%;height:auto"></p><p>${escapeHtml(v.mailingAddress).replace(/\n/g, "<br>")}</p><p><unsubscribe>Unsubscribe</unsubscribe></p></body></html>`;
}
export function contentUrl(requestUrl: string, id: string, token: string) {
  const url = new URL(campaignContentUrl(requestUrl, id, token));
  url.pathname = `/api/public/campaign-monitor/draft/${id}`;
  return url.toString();
}
export function assertReview(review: { status: string; expiresAt: string; connectionAt: string }, connectionAt: string, now = Date.now()) {
  if (review.status !== "review") throw new Error("This draft was already attempted. Check Campaign Monitor before creating another.");
  if (!Number.isFinite(Date.parse(review.expiresAt)) || Date.parse(review.expiresAt) <= now) throw new Error("This review expired. Review the draft again.");
  if (review.connectionAt !== connectionAt) throw new Error("Your Campaign Monitor connection changed. Review the draft again.");
}
export function providerProblem(status: number) {
  if (status === 401) return "Campaign Monitor didn't recognise that key. Check it and reconnect.";
  if (status === 403) return "Campaign Monitor refused access. Check your account's API permissions.";
  if (status === 429) return "Campaign Monitor is busy. Try again later.";
  if (status >= 500) return "Campaign Monitor is having trouble. Try again later.";
  return `Campaign Monitor couldn't accept this change (${status}). Check the selected list and sender details.`;
}
/** One durable claim before any provider write. Never sends, schedules or retries. */
export async function createReviewedDraft(deps: { claim: () => Promise<boolean>; create: () => Promise<string>; finish: (status: "created" | "unknown", id: string | null) => Promise<void> }) {
  if (!await deps.claim()) return { ok: false as const, error: "This draft was already attempted. Check Campaign Monitor before creating another." };
  let id: string | null = null;
  try {
    id = await deps.create();
    await deps.finish("created", id);
    return { ok: true as const, campaignId: id };
  } catch (e) {
    await deps.finish("unknown", id).catch(() => undefined);
    return { ok: false as const, error: `${e instanceof Error ? e.message : "Creation couldn't be confirmed."} Check Campaign Monitor before creating another draft; nothing was sent.` };
  }
}