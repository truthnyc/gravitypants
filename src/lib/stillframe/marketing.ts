import { z } from "zod";

export const publicWebsite = z.string().trim().max(500).transform((value) => value.startsWith("https://") ? value : `https://${value}`).refine((value) => {
  try {
    const u = new URL(value);
    const h = u.hostname.toLowerCase();
    return u.protocol === "https:" && !u.username && !u.password && (!u.port || u.port === "443")
      && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(h) && /\.[a-z]{2,}$/.test(h)
      && !/\.(localhost|local|internal|test|invalid|example)$/.test(h)
      && !h.endsWith(".nip.io") && !h.endsWith(".sslip.io");
  } catch { return false; }
}, "Enter a public HTTPS website address.");

export const outreachInput = z.object({
  website: publicWebsite,
  brand: z.string().trim().min(1, "Enter a brand name.").max(100),
  contact: z.string().trim().max(100).default(""),
  ccNames: z.array(z.string().trim().min(1).max(100)).max(5).default([]),
  notes: z.string().trim().max(2000).default(""),
  offer: z.enum(["try_app", "aimante_preview"]).default("aimante_preview"),
  hasPreview: z.boolean().default(false),
  recipientType: z.enum(["brand", "artist", "nonprofit"]).default("brand"),
  /** The recipient's Aimanté category, used to name up to 3 live peer brands as social proof. */
  category: z.string().trim().max(60).default(""),
});
export const RECIPIENT_TYPES = [
  { id: "brand", label: "Brand" },
  { id: "artist", label: "Artist or photographer" },
  { id: "nonprofit", label: "Nonprofit or event" },
] as const;
/** Peer brands named in an invitation: up to 3 live brands in the same category, never the recipient; none unless at least 2. */
export function socialProofBrands(peers: { name: string; website_url: string | null }[], recipient: { brand: string; website: string }) {
  const host = (u: string | null) => { try { return u ? new URL(u.startsWith("http") ? u : `https://${u}`).hostname.replace(/^www\./, "").toLowerCase() : ""; } catch { return ""; } };
  const own = host(recipient.website), name = recipient.brand.trim().toLowerCase();
  const list = peers.filter((p) => p.name.trim().toLowerCase() !== name && (!own || host(p.website_url) !== own)).map((p) => p.name).slice(0, 3);
  return list.length >= 2 ? list : [];
}
export type OutreachInput = z.infer<typeof outreachInput>;
export const OUTREACH_SETTINGS_KEY = "outreach_sender";
export const outreachSettings = z.object({
  senderName: z.string().trim().max(80).regex(/^[^\r\n<>"@]*$/, "Use a plain name.").default(""),
  mailingAddress: z.string().trim().max(300).default(""),
});
export type OutreachSettings = z.infer<typeof outreachSettings>;
/** Draft limits shown as live counters (subject in characters, bodies in words). */
export const OUTREACH_LIMITS = { subjectChars: 50, emailWords: 100, dmWords: 50, followUpWords: 40 } as const;
export const FOLLOW_UP_AFTER_DAYS = 4;
/** A follow-up is offered once, for a sent invitation in a known thread at least four days old. */
export function followUpDue(row: { sent_at: string | null; follow_up_sent_at: string | null; gmail_thread_id: string | null }, now = Date.now()) {
  return !!row.sent_at && !row.follow_up_sent_at && !!row.gmail_thread_id && now - new Date(row.sent_at).getTime() >= FOLLOW_UP_AFTER_DAYS * 864e5;
}
export const followUpSubject = (subject: string) => /^re:/i.test(subject.trim()) ? subject.trim() : `Re: ${subject.trim()}`;
export const outreachOutput = z.object({
  summary: z.string().min(1).max(1800),
  angle: z.string().min(1).max(1000),
  subject: z.string().min(1).max(200),
  email: z.string().min(1).max(5000),
  dm: z.string().min(1).max(1500),
  brand_description: z.string().max(2000).optional().default(""),
});
/** Brand-facing description must be about the brand only: never our products, reels or the outreach itself. */
export const BRAND_DESCRIPTION_BANNED = /(^|[^\p{L}])(reels?|previews?|outreach|invitations?|aimant[eé]|gravity\s*pants)(?![\p{L}])/iu;
export function cleanBrandDescription(text: string, max = 300) {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t || BRAND_DESCRIPTION_BANNED.test(t)) return "";
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}
export const brandDescriptionEdit = z.object({ id: z.string().uuid(), description: z.string().trim().max(300) });
export type OutreachDraft = z.infer<typeof outreachOutput> & { source: string; readAt: string; outreachId?: string | null };
export const outreachDraftEdit = z.object({
  id: z.string().uuid(),
  subject: z.string().trim().min(1).max(200).refine((v) => !/[\r\n]/.test(v), "Subject must be one line."),
  email: z.string().trim().min(1).max(5000),
  dm: z.string().trim().min(1).max(1500),
});
export type OutreachDraftEdit = z.infer<typeof outreachDraftEdit>;
export function canEditOutreach(row: { status: string; sent_at: string | null }) {
  return row.status === "drafted" && !row.sent_at;
}
export const OUTREACH_STATUSES = ["drafted", "sent", "replied", "accepted", "declined", "onboarded"] as const;
export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];
export const OUTREACH_STATUS_LABEL: Record<OutreachStatus, string> = { drafted: "Drafted", sent: "Sent", replied: "Replied", accepted: "Accepted", declined: "Declined", onboarded: "On Aimanté" };
/** Prefill for Client onboarding from an outreach record; description comes only from the brand-facing description (never the research note). */
export function onboardingPrefill(row: { brand: string; website: string; brand_description?: string | null }, maxDescription: number) {
  const text = (row.brand_description ?? "").trim();
  const description = text.length <= maxDescription ? text : `${text.slice(0, maxDescription - 1).replace(/\s+\S*$/, "")}…`;
  return { name: row.brand.trim(), website: row.website.trim(), description };
}
export const diagnosisOutput = z.object({
  summary: z.string().min(1).max(1800),
  actions: z.array(z.object({ title: z.string().max(150), evidence: z.string().max(1000), experiment: z.string().max(1200), measure: z.string().max(600) })).min(1).max(3),
});
export type Diagnosis = z.infer<typeof diagnosisOutput>;
export const marketingPeriod = z.object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) });
export function marketingRange(days: number, now = new Date()) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  return { from: new Date(end.getTime() - days * 86400000).toISOString(), to: end.toISOString() };
}
export function requireMarketingAdmin(result: { data: unknown; error: unknown }) {
  if (result.error || result.data !== true) throw new Error("Not found");
}
export function parseMarketingJson<T>(text: string, schema: z.ZodType<T>): T {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
  return schema.parse(JSON.parse(cleaned));
}
/** Only supplied contact names may be used in a multi-person greeting. */
export function outreachGreeting(contact: string, ccNames: string[] = []) {
  const names = [contact, ...ccNames].map((name) => name.trim().split(/\s+/)[0] ?? "").filter(Boolean);
  const unique = [...new Set(names)];
  return unique.length ? `Hi ${unique.length > 1 ? `${unique.slice(0, -1).join(", ")} and ${unique.at(-1)}` : unique[0]},` : "Hi,";
}
