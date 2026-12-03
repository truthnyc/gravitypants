import { z } from "zod";

export const marketingSendInput = z.object({
  requestId: z.string().uuid(),
  to: z.string().trim().email().max(254).refine((v) => !/[\r\n]/.test(v)),
  subject: z.string().trim().min(1).max(200).refine((v) => !/[\r\n]/.test(v), "Subject must be one line."),
  body: z.string().trim().min(1).max(5000),
  brand: z.enum(["gravitypants", "aimante"]).default("gravitypants"),
  approved: z.literal(true),
});
export type MarketingSendInput = z.input<typeof marketingSendInput>;
export type EmailBrand = "gravitypants" | "aimante";
export type MarketingSendResult = { status: "sent" | "blocked" | "unknown"; message: string };

const base64 = (s: string) => btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(""));
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const GP_EMAIL_LOGO = "https://gravitypants.com/__l5e/assets-v1/31e22c06-178c-4884-88ea-b373c42a6256/gravity-pants-logo.png";
const INK = "#1D1D1F", MUTED = "#6E6E73", LINK = "#0071E3", FONT = "-apple-system,BlinkMacSystemFont,'SF Pro Text','Helvetica Neue',Arial,sans-serif";

function header(brand: EmailBrand) {
  if (brand === "aimante") return `<div style="font-family:${FONT};font-size:30px;font-weight:600;letter-spacing:-0.04em;line-height:0.9;color:${INK}">Aimant&#233;</div><div style="font-family:${FONT};font-size:11px;color:${MUTED};padding-top:4px">by Gravity Pants</div>`;
  return `<img src="${GP_EMAIL_LOGO}" width="200" alt="Gravity Pants" style="display:block;border:0;width:200px;max-width:100%;height:auto">`;
}
function linkify(text: string) {
  return esc(text).replace(/https:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" style="color:${LINK};text-decoration:underline">${u.replace(/\?.*$/, "").replace(/^https:\/\//, "")}</a>`);
}
/** Calm letterhead HTML for one outreach email; every body paragraph is escaped, URLs become links. */
export function marketingEmailHtml(body: string, brand: EmailBrand, subject = "") {
  const paragraphs = body.trim().split(/\n\s*\n/).map((p) => `<p style="margin:0 0 18px;font-family:${FONT};font-size:16px;line-height:1.6;color:${INK}">${linkify(p).replace(/\n/g, "<br>")}</p>`).join("");
  const site = brand === "aimante" ? "aimante.co" : "gravitypants.com";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head><body style="margin:0;padding:0;background:#ffffff"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:40px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:0 0 32px">${header(brand)}</td></tr><tr><td>${paragraphs}</td></tr><tr><td style="padding:24px 0 0;border-top:1px solid #E5E5EA;font-family:${FONT};font-size:12px;color:${MUTED}"><a href="https://${site}/?utm_source=brand_outreach&amp;utm_medium=email" style="color:${MUTED};text-decoration:none">${site}</a></td></tr></table></td></tr></table></body></html>`;
}
export function marketingRawEmail(input: MarketingSendInput) {
  const v = marketingSendInput.parse(input);
  const subject = /^[\x00-\x7F]*$/.test(v.subject) ? v.subject : `=?UTF-8?B?${base64(v.subject)}?=`;
  const boundary = `gp-${v.requestId}`;
  const wrap = (s: string) => base64(s).replace(/.{1,76}/g, "$&\r\n");
  const mime = [`To: ${v.to}`, `Subject: ${subject}`, "MIME-Version: 1.0", `Content-Type: multipart/alternative; boundary="${boundary}"`, "",
    `--${boundary}`, "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", wrap(v.body),
    `--${boundary}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", wrap(marketingEmailHtml(v.body, v.brand, v.subject)),
    `--${boundary}--`, ""].join("\r\n");
  return base64(mime).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function deliverMarketingEmail(input: MarketingSendInput, deps: {
  claim: () => Promise<boolean>;
  send: (raw: string) => Promise<string>;
  finish: (status: "sent" | "unknown", messageId?: string) => Promise<void>;
}): Promise<MarketingSendResult> {
  const validated = marketingSendInput.parse(input);
  if (!await deps.claim()) return { status: "blocked", message: "This send was already attempted. Check Gmail Sent before sending again." };
  try {
    const id = await deps.send(marketingRawEmail(validated));
    await deps.finish("sent", id);
    return { status: "sent", message: `Sent to ${validated.to}` };
  } catch {
    await deps.finish("unknown").catch(() => undefined);
    return { status: "unknown", message: "Sending could not be confirmed. Check Gmail Sent before creating another send; no automatic retry will occur." };
  }
}