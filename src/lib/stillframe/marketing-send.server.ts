import { z } from "zod";
import { htmlToText } from "./marketing-html";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

type GmailPart = { mimeType?: string | undefined; filename?: string | undefined; body?: { data?: string | undefined } | undefined; parts?: GmailPart[] | undefined };
const gmailPart: z.ZodType<GmailPart> = z.lazy(() => z.object({
  mimeType: z.string().optional(), filename: z.string().optional(),
  body: z.object({ data: z.string().optional() }).optional(), parts: z.array(gmailPart).optional(),
}));
const sentThread = z.object({ messages: z.array(z.object({
  id: z.string().optional(), labelIds: z.array(z.string()).optional(),
  payload: gmailPart.and(z.object({ headers: z.array(z.object({ name: z.string(), value: z.string() })).optional() })).optional(),
})).optional() });

function textParts(part: GmailPart): { plain: string[]; html: string[]; hasAttachment: boolean } {
  if (part.filename) return { plain: [], html: [], hasAttachment: true };
  const out = { plain: [] as string[], html: [] as string[], hasAttachment: false };
  if (part.body?.data && (part.mimeType === "text/plain" || part.mimeType === "text/html")) {
    const data = part.body.data.replace(/-/g, "+").replace(/_/g, "/");
    const text = new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));
    if (part.mimeType === "text/plain") out.plain.push(text);
    else out.html.push(htmlToText(text));
  }
  for (const child of part.parts ?? []) {
    const result = textParts(child);
    out.plain.push(...result.plain); out.html.push(...result.html);
    out.hasAttachment ||= result.hasAttachment;
  }
  return out;
}

/** Read only the original sent message, never a later reply, snippet or mutable draft. */
export function originalInvitation(thread: unknown, messageId: string, gmailMessageId?: string) {
  const parsed = sentThread.parse(thread);
  const message = parsed.messages?.find((m) => m.labelIds?.includes("SENT") &&
    ((!!gmailMessageId && m.id === gmailMessageId) || m.payload?.headers?.some((h) => h.name.toLowerCase() === "message-id" && h.value.trim() === messageId.trim())));
  if (!message?.payload) throw new Error("Couldn't find the original sent invitation in Gmail. Nothing was drafted or sent.");
  const parts = textParts(message.payload);
  const body = (parts.plain.length ? parts.plain : parts.html).join("\n\n").trim();
  if (!body) throw new Error("Couldn't read the original invitation. Nothing was drafted or sent.");
  const subject = message.payload.headers?.find((h) => h.name.toLowerCase() === "subject")?.value ?? "";
  return { subject, body, hasAttachment: parts.hasAttachment };
}

export async function readOriginalInvitation(threadId: string, messageId: string, gmailMessageId?: string) {
  return originalInvitation(await gmail(`/users/me/threads/${encodeURIComponent(threadId)}?format=full`), messageId, gmailMessageId);
}

async function gmail(path: string, body?: object): Promise<Record<string, unknown>> {
  const key = process.env['LOVABLE_API_KEY'];
  const connection = process.env['GOOGLE_MAIL_API_KEY'];
  if (!key || !connection) throw new Error("Connect Gmail before sending invitations.");
  const response = await fetch(`${GATEWAY_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${key}`, "X-Connection-Api-Key": connection, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error(`Gmail request failed [${response.status}]: ${detail}`);
    if (detail.includes("Mail service not enabled")) throw new Error("Gmail is not enabled for the connected Google account. Enable Gmail for that account or connect an account with an active Gmail inbox.");
    throw new Error(`Gmail request failed [${response.status}]: ${detail}`);
  }
  return response.json();
}

export async function marketingSender() {
  const profile = await gmail("/users/me/profile");
  if (typeof profile['emailAddress'] !== "string") throw new Error("Gmail did not return a sender address.");
  return { email: profile['emailAddress'] };
}

export async function sendMarketingRaw(raw: string) {
  const result = await gmail("/users/me/messages/send", { raw });
  if (typeof result['id'] !== "string") throw new Error("Gmail did not confirm the message.");
  return result['id'];
}
/** Sends a raw message, optionally inside an existing Gmail thread; returns Gmail's message and thread ids. */
export async function sendMarketingMessage(raw: string, threadId?: string) {
  const result = await gmail("/users/me/messages/send", threadId ? { raw, threadId } : { raw });
  if (typeof result['id'] !== "string") throw new Error("Gmail did not confirm the message.");
  return { id: result['id'], threadId: typeof result['threadId'] === "string" ? result['threadId'] : null };
}

/** For each thread, the earliest message time not sent from `ownEmail` (i.e. the brand's reply). Uses metadata only. */
export async function threadReplyTimes(threadIds: string[], ownEmail: string) {
  const out = new Map<string, { at: string; snippet: string }>();
  const own = ownEmail.toLowerCase();
  for (const id of threadIds) {
    try {
      const t = await gmail(`/users/me/threads/${encodeURIComponent(id)}?format=metadata&metadataHeaders=From&fields=messages(internalDate,labelIds,snippet,payload/headers)`);
      const reply = earliestReplyMessage(t, own);
      if (reply) out.set(id, reply);
    } catch (e) { console.error("Reply check failed", id, e); }
  }
  return out;
}
export function earliestReply(thread: Record<string, unknown>, ownEmail: string): string | null {
  return earliestReplyMessage(thread, ownEmail)?.at ?? null;
}
/** A reply counts as approval when it opens with a plain "yes" (optionally "yes please", "yes!", etc.). */
export function isYesReply(snippet: string) {
  return /^\s*(yes|yep|yeah|sure|absolutely|definitely)\b/i.test(snippet.replace(/&#39;|['"‘’“”]/g, ""));
}
export function earliestReplyMessage(thread: Record<string, unknown>, ownEmail: string): { at: string; snippet: string } | null {
  const msgs = (thread["messages"] ?? []) as { internalDate?: string; snippet?: string; labelIds?: string[]; payload?: { headers?: { name: string; value: string }[] } }[];
  const times = msgs.filter((m) => {
    if (m.labelIds?.includes("SENT")) return false;
    const from = m.payload?.headers?.find((h) => h.name.toLowerCase() === "from")?.value.toLowerCase() ?? "";
    return !!from && !from.includes(ownEmail);
  }).map((m) => ({ t: Number(m.internalDate), snippet: m.snippet ?? "" })).filter((m) => m.t > 0).sort((a, b) => a.t - b.t);
  return times[0] ? { at: new Date(times[0].t).toISOString(), snippet: times[0].snippet } : null;
}
