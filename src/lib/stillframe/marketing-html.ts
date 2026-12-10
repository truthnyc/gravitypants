/**
 * Custom HTML email preparation shared by the browser (previews, warnings) and the server (final send).
 * Allowlist-based and dependency-free so it runs identically in browsers and Workers.
 */
export const HTML_MAX_CHARS = 400_000;
export const GMAIL_CLIP_BYTES = 100 * 1024;
export const MERGE_FIELDS = ["first_name", "brand_name", "reel_link", "sender_name"] as const;
export type MergeField = (typeof MERGE_FIELDS)[number];
export type MergeValues = Partial<Record<MergeField, string>>;
/** List sends go to everyone at once, so only values that are the same for every subscriber are allowed. */
export const LIST_SAFE_FIELDS: MergeField[] = ["sender_name", "reel_link"];

export type PreparedHtml = { html: string; text: string; errors: string[]; warnings: string[] };

const ALLOWED_TAGS = new Set(["a", "abbr", "b", "blockquote", "br", "center", "code", "div", "em", "font", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "i", "img", "li", "ol", "p", "pre", "s", "small", "span", "strong", "sub", "sup", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "u", "ul", "picture", "source"]);
const VOID_TAGS = new Set(["br", "hr", "img", "source"]);
/** Whole elements (with their content) that are removed. */
const DROP_WITH_CONTENT = ["script", "noscript", "iframe", "frame", "frameset", "object", "embed", "applet", "form", "button", "select", "textarea", "svg", "math", "template", "title", "head"];
const ALLOWED_ATTRS = new Set(["style", "href", "src", "srcset", "alt", "width", "height", "align", "valign", "bgcolor", "background", "border", "cellpadding", "cellspacing", "colspan", "rowspan", "role", "target", "title", "class", "id", "color", "face", "size", "dir", "lang", "media", "type"]);
const URL_ATTRS = new Set(["href", "src", "background"]);

const escapeHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const decode = (t: string) => t.replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n) % 0x110000)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16) % 0x110000));
const MERGE_RE = /\{\{\s*([a-z_]+)\s*\}\}/gi;

/** Merge fields still present in the HTML (known ones only) and any unknown ones. */
export function mergeFieldsIn(html: string) {
  const known = new Set<MergeField>(), unknown = new Set<string>();
  for (const m of html.matchAll(MERGE_RE)) {
    const name = (m[1] ?? "").toLowerCase();
    if ((MERGE_FIELDS as readonly string[]).includes(name)) known.add(name as MergeField); else unknown.add(name);
  }
  return { known: [...known], unknown: [...unknown] };
}
/** Fields used by the HTML that have no value yet. */
export function unfilledFields(html: string, values: MergeValues): MergeField[] {
  return mergeFieldsIn(html).known.filter((f) => !values[f]?.trim());
}
/** Fills merge fields; values are escaped, and empty values are left in place so sending stays blocked. */
export function fillMergeFields(html: string, values: MergeValues) {
  return html.replace(MERGE_RE, (all, raw: string) => {
    const value = values[raw.toLowerCase() as MergeField]?.trim();
    return value ? escapeHtml(value) : all;
  });
}

function safeUrl(value: string, attr: string): { ok: boolean; reason?: string } {
  const v = decode(value).trim().replace(/[\u0000-\u001F\s]+/g, "");
  if (!v || v.startsWith("#")) return { ok: attr === "href" };
  if (/^\{\{\s*reel_link\s*\}\}$/i.test(v)) return { ok: true };
  if (/^https:\/\//i.test(v)) return { ok: true };
  if (attr === "href" && /^mailto:/i.test(v)) return { ok: true };
  if (attr === "src" && /^cid:/i.test(v)) return { ok: true };
  if (attr !== "href" && /^data:image\/(png|gif|jpe?g|webp);base64,/i.test(v)) return { ok: true, reason: "data-image" };
  if (/^http:\/\//i.test(v)) return { ok: false, reason: "http" };
  return { ok: false, reason: "unsafe" };
}
function safeCss(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/expression\s*\(|behaviou?r\s*:|-moz-binding|javascript:|vbscript:|@import[^;]*;?/gi, "")
    .replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (all, _q, url: string) => (/^https:\/\//i.test(url.trim()) ? `url("${url.trim().replace(/["\\]/g, "")}")` : "none"))
    .replace(/[<>]/g, "");
}

type Rule = { selector: string; decl: string };
/** Very small CSS parser: simple selectors are inlined, @media blocks are kept in a head style. */
function parseCss(css: string) {
  const rules: Rule[] = [];
  const media: string[] = [];
  let rest = safeCss(css);
  rest = rest.replace(/@media[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/gi, (block) => { media.push(block); return ""; });
  rest = rest.replace(/@[a-z-]+[^{;]*(\{[^{}]*\}|;)/gi, "");
  for (const m of rest.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const decl = (m[2] ?? "").trim().replace(/;?\s*$/, "");
    if (!decl) continue;
    for (const sel of (m[1] ?? "").split(",")) {
      const s = sel.trim();
      if (/^([a-z][a-z0-9]*)?(\.[\w-]+|#[\w-]+)?$/i.test(s) && s) rules.push({ selector: s, decl });
    }
  }
  return { rules, media };
}
function matches(selector: string, tag: string, cls: string[], id: string) {
  const m = selector.match(/^([a-z][a-z0-9]*)?(?:\.([\w-]+)|#([\w-]+))?$/i);
  if (!m) return false;
  if (m[1] && m[1].toLowerCase() !== tag) return false;
  if (m[2] && !cls.includes(m[2])) return false;
  if (m[3] && m[3] !== id) return false;
  return true;
}
const specificity = (s: string) => (s.includes("#") ? 100 : 0) + (s.includes(".") ? 10 : 0) + (/^[a-z]/i.test(s) ? 1 : 0);

/** Sanitises, inlines CSS and checks links/images. Run on save, on preview and again on the server before sending. */
export function prepareEmailHtml(input: string): PreparedHtml {
  const errors: string[] = [], warnings: string[] = [];
  if (input.length > HTML_MAX_CHARS) errors.push("This HTML is too large to send. Keep it under 400 KB.");
  let src = input.slice(0, HTML_MAX_CHARS).replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/<!doctype[^>]*>/gi, "").replace(/<\?[\s\S]*?\?>/g, "");
  const styles: string[] = [];
  src = src.replace(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi, (_, css: string) => { styles.push(css); return ""; });
  let removedActive = /<script\b|\son[a-z]+\s*=|javascript:/i.test(src);
  for (const tag of DROP_WITH_CONTENT) src = src.replace(new RegExp(`<${tag}\\b[\\s\\S]*?(<\\/${tag}\\s*>|$)`, "gi"), (m) => { if (tag !== "title" && tag !== "head") removedActive = true; return ""; });
  const body = src.match(/<body\b[^>]*>([\s\S]*?)(<\/body\s*>|$)/i);
  if (body) src = body[1] ?? "";
  const { rules, media } = parseCss(styles.join("\n"));
  rules.sort((a, b) => specificity(a.selector) - specificity(b.selector));

  let http = false, unsafe = false, dataImg = false, missingAlt = 0;
  const open: string[] = [];
  let out = "";
  const tagRe = /<\/?([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g;
  let last = 0;
  for (const m of src.matchAll(tagRe)) {
    out += src.slice(last, m.index).replace(/</g, "&lt;").replace(/>/g, "&gt;");
    last = m.index + m[0].length;
    const tag = (m[1] ?? "").toLowerCase();
    const closing = m[0].startsWith("</");
    if (!ALLOWED_TAGS.has(tag)) { if (/^(input|link|meta|base|frame|param)$/.test(tag)) removedActive = true; continue; }
    if (closing) {
      if (VOID_TAGS.has(tag)) continue;
      const at = open.lastIndexOf(tag);
      if (at < 0) continue;
      while (open.length > at) out += `</${open.pop()}>`;
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of (m[2] ?? "").matchAll(/([^\s"'>\/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      const name = (a[1] ?? "").toLowerCase();
      const value = a[2] ?? a[3] ?? a[4] ?? "";
      if (name.startsWith("on")) { removedActive = true; continue; }
      if (!ALLOWED_ATTRS.has(name)) continue;
      if (URL_ATTRS.has(name)) {
        const check = safeUrl(value, name);
        if (!check.ok) { if (check.reason === "http") http = true; else if (check.reason === "unsafe") { unsafe = true; removedActive ||= /javascript:|vbscript:/i.test(value); } continue; }
        if (check.reason === "data-image") dataImg = true;
      }
      if (name === "srcset" && !decode(value).split(",").every((p) => /^\s*https:\/\//i.test(p))) { if (/http:\/\//i.test(value)) http = true; continue; }
      attrs[name] = decode(value);
    }
    const cls = (attrs["class"] ?? "").split(/\s+/).filter(Boolean), id = attrs["id"] ?? "";
    const inlined = rules.filter((r) => matches(r.selector, tag, cls, id)).map((r) => r.decl);
    const style = [...inlined, attrs["style"] ?? ""].map((s) => safeCss(s).trim().replace(/;\s*$/, "")).filter(Boolean).join(";");
    if (style) attrs["style"] = style; else delete attrs["style"];
    if (tag === "a" && attrs["href"]) attrs["target"] = "_blank";
    if (tag === "img" && !attrs["alt"]?.trim() && attrs["alt"] !== "") missingAlt++;
    if (tag === "img" && attrs["alt"] === undefined) attrs["alt"] = "";
    const rendered = Object.entries(attrs).map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join("");
    out += `<${tag}${rendered}>`;
    if (!VOID_TAGS.has(tag)) open.push(tag);
  }
  out += src.slice(last).replace(/</g, "&lt;").replace(/>/g, "&gt;");
  while (open.length) out += `</${open.pop()}>`;

  if (removedActive) warnings.push("Scripts, forms, frames and click handlers were removed; email apps don't run them.");
  if (http) errors.push("Every link and image must start with https://. Update the http:// addresses.");
  if (unsafe) warnings.push("Some links or images used an unsupported address and were removed.");
  if (dataImg) warnings.push("Embedded images (data:) are often hidden by Gmail. Host images on an https:// address instead.");
  if (missingAlt) warnings.push(`${missingAlt} image${missingAlt === 1 ? " has" : "s have"} no alt text, so readers with images off see nothing.`);
  const unknown = mergeFieldsIn(out).unknown;
  if (unknown.length) errors.push(`Unknown merge field${unknown.length === 1 ? "" : "s"}: ${unknown.map((u) => `{{${u}}}`).join(", ")}.`);
  if (!htmlToText(out).trim()) errors.push("Add some text to the email.");
  const head = media.length ? `<style>${media.join("\n")}</style>` : "";
  const html = `${head}${out.trim()}`;
  const bytes = new TextEncoder().encode(html).length;
  if (bytes > GMAIL_CLIP_BYTES) warnings.push(`This email is ${Math.round(bytes / 1024)} KB. Gmail cuts off emails over about 100 KB.`);
  return { html, text: htmlToText(out), errors, warnings };
}

/** Plain-text alternative: block elements become line breaks, links keep their address. */
export function htmlToText(html: string) {
  return decode(html
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, label: string) => {
      const text = label.replace(/<[^>]+>/g, "").trim();
      const url = decode(href);
      return !text ? url : text === url || url.startsWith("mailto:") ? text : `${text} (${url})`;
    })
    .replace(/<img\b[^>]*alt="([^"]+)"[^>]*>/gi, "$1")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|tr|li|blockquote|table|center|pre)>/gi, "\n\n")
    .replace(/<li\b[^>]*>/gi, "- ")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export type FooterOpts = { provider: "gmail" | "campaign-monitor"; mailingAddress?: string; knownContact?: boolean; optOutLine: string };
/** Required footer: Gmail adds the opt-out line and mailing address (skipped only for known contacts); lists always unsubscribe. */
export function footerHtml(o: FooterOpts) {
  const address = o.mailingAddress?.trim() ? `<br>${escapeHtml(o.mailingAddress.trim()).replace(/\n/g, "<br>")}` : "";
  const style = "margin:24px 0 0;padding-top:16px;border-top:1px solid #E5E5EA;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;font-size:12px;line-height:1.5;color:#6E6E73";
  if (o.provider === "campaign-monitor") return `<p style="${style}">${address ? address.slice(4) + "<br>" : ""}<unsubscribe>Unsubscribe</unsubscribe></p>`;
  if (o.knownContact) return "";
  return `<p style="${style}">${escapeHtml(o.optOutLine)}${address}</p>`;
}
export function footerText(o: FooterOpts) {
  if (o.provider === "campaign-monitor") return [o.mailingAddress?.trim(), "Unsubscribe: [unsubscribe link]"].filter(Boolean).join("\n");
  if (o.knownContact) return "";
  return [o.optOutLine, o.mailingAddress?.trim()].filter(Boolean).join("\n");
}
/** Full HTML document with the sanitised content and required footer. The body has no attributes so the exact-HTML preflight can compare it. */
export function customEmailDocument(prepared: string, subject: string, footer: string) {
  const media = prepared.match(/^<style>[\s\S]*?<\/style>/)?.[0] ?? "";
  const content = prepared.slice(media.length);
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title>${media}</head><body><div style="max-width:640px;margin:0 auto">${content}${footer}</div></body></html>`;
}
/** Server gate: returns the prepared HTML or throws the first reason it can't be sent. */
export function assertSendableHtml(html: string, allowedFields: readonly MergeField[] = []) {
  const prepared = prepareEmailHtml(html);
  if (prepared.errors.length) throw new Error(prepared.errors[0]);
  const left = mergeFieldsIn(prepared.html).known.filter((f) => !allowedFields.includes(f));
  if (left.length) throw new Error(`Fill in ${left.map((f) => `{{${f}}}`).join(", ")} before sending.`);
  return prepared;
}
