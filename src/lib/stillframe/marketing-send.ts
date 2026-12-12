import { z } from "zod";
import { HTML_MAX_CHARS, assertSendableHtml, customEmailDocument, footerHtml, footerText } from "./marketing-html";

export const PREVIEW_MAX_BYTES = 5 * 1024 * 1024;
export const previewMedia = z.object({
  name: z.string().trim().min(1).max(120).regex(/^[^\r\n"\\/]+$/, "Rename the file without quotes or slashes."),
  type: z.enum(["image/gif", "image/png", "image/jpeg", "video/mp4"]),
  data: z.string().max(Math.ceil(PREVIEW_MAX_BYTES / 3) * 4 + 8).regex(/^[A-Za-z0-9+/]+={0,2}$/, "The preview file couldn't be read."),
});
export type PreviewMedia = z.infer<typeof previewMedia>;

export const marketingAddress = z.string().refine((v) => !/[\r\n]/.test(v), "Email addresses must be one line.").pipe(z.string().trim().email().max(254));
export const marketingCc = z.array(marketingAddress).max(5).default([]).transform((addresses) => addresses.filter((address, index) => addresses.findIndex((other) => other.toLowerCase() === address.toLowerCase()) === index));
export const splitCc = (text: string) => text.trim() ? text.split(",").map((address) => address.trim()) : [];
export function ccError(addresses: string[], to: string) {
  const invalid = addresses.find((address) => !marketingAddress.safeParse(address).success);
  if (invalid !== undefined) return `Check the Cc address: ${invalid}`;
  if (addresses.length > 5) return "Add up to 5 Cc addresses.";
  if (addresses.some((address) => address.toLowerCase() === to.trim().toLowerCase())) return "A Cc address must not match the To address.";
  return "";
}
export const marketingFollowUpInput = z.object({ id: z.string().uuid(), requestId: z.string().uuid(), body: z.string().trim().min(1).max(1500), cc: marketingCc, knownContact: z.boolean().default(false), includePreview: z.boolean().default(false), approved: z.literal(true) });
export const marketingSendInput = z.object({
  requestId: z.string().uuid(),
  to: marketingAddress,
  cc: marketingCc,
  knownContact: z.boolean().default(false),
  subject: z.string().trim().min(1).max(200).refine((v) => !/[\r\n]/.test(v), "Subject must be one line."),
  body: z.string().trim().max(5000).default(""),
  /** Custom HTML content; sanitised again on the server before sending. */
  html: z.string().max(HTML_MAX_CHARS).optional(),
  brand: z.enum(["gravitypants", "aimante"]).default("gravitypants"),
  outreachId: z.string().uuid().optional(),
  media: previewMedia.optional(),
  approved: z.literal(true),
}).refine((v) => !v.cc.some((address) => address.toLowerCase() === v.to.toLowerCase()), { message: "A Cc address must not match the To address.", path: ["cc"] })
  .refine((v) => !!v.body || !!v.html?.trim(), { message: "Write the email first.", path: ["body"] });
export type MarketingSendInput = z.input<typeof marketingSendInput>;
export type EmailBrand = "gravitypants" | "aimante";
export type MarketingSendResult = { status: "sent" | "blocked" | "unknown"; message: string };
/** Envelope details the server derives (sender, footer address, thread); never taken from the browser for follow-ups. */
export type EmailEnvelope = { fromEmail?: string; senderName?: string; mailingAddress?: string; inReplyTo?: string; messageId?: string; trackingId?: string; inviteToken?: string };
export type EmailTracking = { base: string; id: string };
/** Where invitation open pixels and click redirects are served (the published site). */
export const TRACKING_BASE = "https://gravitypants.com";
/** Click redirects only lead to our own sites, so the tracker can never be used as an open redirect. */
const TRACKED_HOSTS = new Set(["aimante.co", "www.aimante.co", "gravitypants.com", "www.gravitypants.com"]);
export function isTrackableUrl(url: string) {
  try { const u = new URL(url); return u.protocol === "https:" && TRACKED_HOSTS.has(u.hostname); } catch { return false; }
}
/** Personal "Approve my reel" link; carries only the unguessable token, never the email or row id. */
export function inviteUrl(token: string) {
  return `https://aimante.co/join?invite=${encodeURIComponent(token)}&utm_source=brand_outreach&utm_medium=email#apply`;
}
const APPROVE_TEXT = "Or just reply \u2018yes\u2019.";
/** Index of the paragraph that mentions the attached reel (button goes under it). */
export function attachedParagraphIndex(paragraphs: string[]) {
  // Brand invitations end with their own "Or just reply 'yes'" line: the button goes right above it.
  const reply = paragraphs.findIndex((p) => /^or just reply/i.test(p.trim()));
  if (reply > 0) return reply - 1;
  const i = paragraphs.findIndex((p) => /attached/i.test(p));
  return i >= 0 ? i : Math.min(2, paragraphs.length - 1);
}
export const endsWithReplyLine = (paragraphs: string[]) => paragraphs.some((p) => /^or just reply/i.test(p.trim()));
function approveButton(href: string, withReply = true) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 8px"><tr><td align="center" bgcolor="#0071E3" style="border-radius:8px;background:#0071E3"><a href="${esc(href)}" target="_blank" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:16px;font-weight:500;line-height:20px;color:#ffffff;text-decoration:none;border-radius:8px">View &amp; approve the reel</a></td></tr></table>${withReply ? `<p style="margin:0 0 18px;font-family:${FONT};font-size:13px;line-height:1.5;color:${MUTED}">${esc(APPROVE_TEXT)}</p>` : `<div style="height:10px"></div>`}`;
}
export function trackedClickUrl(t: EmailTracking, url: string) {
  return isTrackableUrl(url) ? `${t.base}/api/public/outreach/click/${t.id}?to=${encodeURIComponent(url)}` : url;
}

const base64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const word = (s: string) => /^[\x20-\x7E]*$/.test(s) ? s : `=?UTF-8?B?${base64(s)}?=`;
export const GP_EMAIL_LOGO = "https://gravitypants.com/__l5e/assets-v1/31e22c06-178c-4884-88ea-b373c42a6256/gravity-pants-logo.png";
export const OPT_OUT_LINE = "Not interested? Reply \u201cno thanks\u201d and we won\u2019t email again.";
const INK = "#1D1D1F", MUTED = "#6E6E73", LINK = "#0071E3", FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',Arial,sans-serif";

export const wordCount = (t: string) => (t.trim().match(/\S+/g) ?? []).length;
/** Display name in the From header: "Ana from Aimanté" / "Ana from Gravity Pants". */
export function senderDisplay(name: string, brand: EmailBrand) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  return `${first} from ${brand === "aimante" ? "Aimanté" : "Gravity Pants"}`;
}
export function plainFooter(mailingAddress = "") {
  return [OPT_OUT_LINE, mailingAddress.trim()].filter(Boolean).join("\n");
}

function header(brand: EmailBrand) {
  if (brand === "aimante") return `<div style="font-family:${FONT};font-size:30px;font-weight:600;letter-spacing:-0.04em;line-height:0.9;color:${INK}">Aimant&#233;</div><div style="font-family:${FONT};font-size:11px;color:${MUTED};padding-top:4px">by Gravity Pants</div>`;
  return `<img src="${GP_EMAIL_LOGO}" width="200" alt="Gravity Pants" style="display:block;border:0;width:200px;max-width:100%;height:auto">`;
}
function linkify(text: string, tracking?: EmailTracking) {
  const links = /\[([^\]\r\n]+)\]\((https:\/\/[^\s)]+)\)|https:\/\/[^\s<]+[^\s<.,;:!?)]/g;
  let html = "", last = 0;
  for (const match of text.matchAll(links)) {
    const index = match.index;
    html += esc(text.slice(last, index));
    const label = match[1], rawUrl = match[2] ?? match[0];
    const url = esc(tracking ? trackedClickUrl(tracking, rawUrl) : rawUrl);
    const shown = label === undefined ? rawUrl.replace(/\?.*$/, "").replace(/^https:\/\//, "") : label;
    html += `<a href="${url}" style="color:${LINK};text-decoration:underline">${esc(shown)}</a>`;
    last = index + match[0].length;
  }
  return html + esc(text.slice(last));
}
/** Calm letterhead HTML; body escaped, URLs linked. `previewSrc` places the preview GIF under the first paragraph. */
export function marketingEmailHtml(body: string, brand: EmailBrand, subject = "", opts: { previewSrc?: string; mailingAddress?: string; tracking?: EmailTracking; inviteToken?: string; knownContact?: boolean } = {}) {
  const paras = body.trim().split(/\n\s*\n/);
  const ps = paras.map((p) => `<p style="margin:0 0 18px;font-family:${FONT};font-size:16px;line-height:1.6;color:${INK}">${linkify(p, opts.tracking).replace(/\n/g, "<br>")}</p>`);
  if (brand === "aimante" && opts.inviteToken) {
    const url = inviteUrl(opts.inviteToken);
    ps.splice(attachedParagraphIndex(paras) + 1, 0, approveButton(opts.tracking ? trackedClickUrl(opts.tracking, url) : url, !endsWithReplyLine(paras)));
  }
  if (opts.previewSrc) ps.splice(1, 0, `<img src="${esc(opts.previewSrc)}" alt="Reel preview" style="max-width:320px;width:100%;height:auto;border-radius:8px;display:block;margin:16px 0">`);
  const site = brand === "aimante" ? "aimante.co" : "gravitypants.com";
  const pixel = opts.tracking ? `<img src="${esc(`${opts.tracking.base}/api/public/outreach/open/${opts.tracking.id}.gif`)}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px">` : "";
  const address = opts.mailingAddress?.trim() ? `<br>${esc(opts.mailingAddress.trim()).replace(/\n/g, "<br>")}` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head><body style="margin:0;padding:0;background:#ffffff"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:40px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:0 0 32px">${header(brand)}</td></tr><tr><td>${ps.join("")}</td></tr><tr><td style="padding:24px 0 0;border-top:1px solid #E5E5EA;font-family:${FONT};font-size:12px;line-height:1.5;color:${MUTED}">${opts.knownContact ? "" : `${esc(OPT_OUT_LINE)}${address}<br>`}<a href="https://${site}/?utm_source=brand_outreach&amp;utm_medium=email" style="color:${MUTED};text-decoration:none">${site}</a>${pixel}</td></tr></table></td></tr></table></body></html>`;
}
export function marketingRawEmail(input: MarketingSendInput, env: EmailEnvelope = {}) {
  const v = marketingSendInput.parse(input);
  const b = `gp-${v.requestId}`;
  const wrap = (s: string) => s.replace(/.{1,76}/g, "$&\r\n");
  const invite = v.brand === "aimante" && env.inviteToken ? env.inviteToken : undefined;
  const custom = v.html?.trim() ? customHtmlParts(v.html, v.subject, v.knownContact, env) : null;
  const paras = v.body.trim().split(/\n\s*\n/);
  if (invite && !custom) paras.splice(attachedParagraphIndex(paras) + 1, 0, `View & approve the reel: ${inviteUrl(invite)}`);
  const text = custom ? custom.text : `${paras.join("\n\n")}${v.knownContact ? "" : `\n\n--\n${plainFooter(env.mailingAddress)}`}`;
  const inlineImage = v.media?.type.startsWith("image/") ?? false;
  const html = custom ? custom.html : marketingEmailHtml(v.body, v.brand, v.subject, { knownContact: v.knownContact, ...(inlineImage ? { previewSrc: "cid:preview-media" } : {}), ...(env.mailingAddress ? { mailingAddress: env.mailingAddress } : {}), ...(env.trackingId ? { tracking: { base: TRACKING_BASE, id: env.trackingId } } : {}), ...(invite ? { inviteToken: invite } : {}) });
  const alt = [`Content-Type: multipart/alternative; boundary="${b}-alt"`, "",
    `--${b}-alt`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", wrap(base64(text)),
    `--${b}-alt`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", wrap(base64(html)),
    `--${b}-alt--`];
  const body = !v.media ? alt : [`Content-Type: multipart/${inlineImage ? "related" : "mixed"}; boundary="${b}-out"`, "", `--${b}-out`, ...alt, `--${b}-out`,
    `Content-Type: ${v.media.type}; name="${v.media.name}"`, "Content-Transfer-Encoding: base64",
    ...(inlineImage ? ["Content-ID: <preview-media>"] : []), `Content-Disposition: ${inlineImage ? "inline" : "attachment"}; filename="${v.media.name}"`, "", wrap(v.media.data), `--${b}-out--`];
  const from = env.fromEmail ? [`From: ${env.senderName ? `${word(senderDisplay(env.senderName, v.brand))} ` : ""}<${env.fromEmail}>`] : [];
  const thread = env.inReplyTo ? [`In-Reply-To: ${env.inReplyTo}`, `References: ${env.inReplyTo}`] : [];
  const mime = [...from, `To: ${v.to}`, ...(v.cc.length ? [`Cc: ${v.cc.join(", ")}`] : []), `Subject: ${word(v.subject)}`, ...(env.messageId ? [`Message-ID: ${env.messageId}`] : []), ...thread, "MIME-Version: 1.0", ...body, ""].join("\r\n");
  return base64(mime).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Custom HTML: sanitised, merge fields must be filled, required footer and plain-text part always added. */
export function customHtmlParts(raw: string, subject: string, knownContact: boolean, env: EmailEnvelope = {}) {
  const prepared = assertSendableHtml(raw);
  const tracking = env.trackingId ? { base: TRACKING_BASE, id: env.trackingId } : null;
  let content = prepared.html;
  if (tracking) {
    content = content.replace(/href="(https:[^"]+)"/g, (all, url: string) => {
      const real = url.replace(/&amp;/g, "&");
      return isTrackableUrl(real) ? `href="${esc(trackedClickUrl(tracking, real))}"` : all;
    }) + `<img src="${esc(`${tracking.base}/api/public/outreach/open/${tracking.id}.gif`)}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px">`;
  }
  const opts = { provider: "gmail" as const, knownContact, optOutLine: OPT_OUT_LINE, ...(env.mailingAddress ? { mailingAddress: env.mailingAddress } : {}) };
  const foot = footerText(opts);
  return { html: customEmailDocument(content, subject, footerHtml(opts)), text: foot ? `${prepared.text}\n\n--\n${foot}` : prepared.text };
}

export async function deliverMarketingEmail(input: MarketingSendInput, deps: {
  claim: () => Promise<boolean>;
  send: (raw: string) => Promise<string>;
  finish: (status: "sent" | "unknown", messageId?: string) => Promise<void>;
}, env: EmailEnvelope = {}): Promise<MarketingSendResult> {
  const validated = marketingSendInput.parse(input);
  if (!await deps.claim()) return { status: "blocked", message: "This send was already attempted. Check Gmail Sent before sending again." };
  try {
    const id = await deps.send(marketingRawEmail(validated, env));
    await deps.finish("sent", id);
    return { status: "sent", message: `Sent to ${validated.to}` };
  } catch {
    await deps.finish("unknown").catch(() => undefined);
    return { status: "unknown", message: "Sending could not be confirmed. Check Gmail Sent before creating another send; no automatic retry will occur." };
  }
}
