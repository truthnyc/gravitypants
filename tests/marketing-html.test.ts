import { describe, expect, it } from "vitest";
import { fillMergeFields, prepareEmailHtml, unfilledFields, assertSendableHtml, htmlToText } from "../src/lib/stillframe/marketing-html";
import { deliverMarketingEmail, marketingRawEmail, OPT_OUT_LINE } from "../src/lib/stillframe/marketing-send";
import { campaignHtml, campaignInput, deliverCampaign } from "../src/lib/stillframe/marketing-campaign";
import { requireMarketingAdmin } from "../src/lib/stillframe/marketing";

const decodeRaw = (raw: string) => {
  const mime = atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
  const parts = [...mime.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([\s\S]*?)\r\n--/g)].map((m) => new TextDecoder().decode(Uint8Array.from(atob((m[1] ?? "").replace(/\r\n/g, "")), (c) => c.charCodeAt(0))));
  return { text: parts[0] ?? "", html: parts[1] ?? "" };
};

describe("Custom HTML sanitiser", () => {
  it("strips scripts, event handlers, iframes and forms", () => {
    const out = prepareEmailHtml(`<script>alert(1)</script><p onclick="steal()" onmouseover=x>Hi</p><iframe src="https://x.com"></iframe><form><input name=a></form><a href="javascript:alert(1)">x</a>`);
    expect(out.html).not.toMatch(/script|onclick|onmouseover|iframe|<form|<input|javascript:/i);
    expect(out.html).toContain("<p>Hi</p>");
  });
  it("blocks http:// links and images", () => {
    expect(prepareEmailHtml(`<p><a href="http://shop.com">Shop</a></p>`).errors.join()).toMatch(/https/);
    expect(prepareEmailHtml(`<p>Hi</p><img src="http://shop.com/a.png" alt="a">`).errors.join()).toMatch(/https/);
    expect(prepareEmailHtml(`<p><a href="https://shop.com">Shop</a></p>`).errors).toEqual([]);
  });
  it("warns above about 100 KB and for images without alt text", () => {
    expect(prepareEmailHtml(`<p>${"a".repeat(110 * 1024)}</p>`).warnings.join()).toMatch(/100 KB/);
    expect(prepareEmailHtml(`<p>Hi</p><img src="https://x.com/a.png">`).warnings.join()).toMatch(/alt text/);
  });
  it("inlines simple CSS rules", () => {
    expect(prepareEmailHtml(`<style>p.lead{color:#111}</style><p class="lead">Hi</p>`).html).toContain('style="color:#111"');
  });
  it("always builds a plain-text version", () => {
    expect(htmlToText(`<p>Hello <a href="https://gravitypants.com">site</a></p><p>Bye</p>`)).toBe("Hello site (https://gravitypants.com)\n\nBye");
  });
});

describe("Merge fields", () => {
  const html = "<p>Hi {{first_name}}, from {{sender_name}} about {{brand_name}}</p>";
  it("lists unfilled fields and blocks sending while any remain", () => {
    expect(unfilledFields(html, { sender_name: "Ana" })).toEqual(["first_name", "brand_name"]);
    expect(() => assertSendableHtml(fillMergeFields(html, { sender_name: "Ana" }))).toThrow(/first_name/);
    expect(() => assertSendableHtml(fillMergeFields(html, { sender_name: "Ana", first_name: "Jo", brand_name: "Purl" }))).not.toThrow();
  });
  it("escapes filled values", () => {
    expect(fillMergeFields("<p>{{first_name}}</p>", { first_name: "<b>x</b>" })).toBe("<p>&lt;b&gt;x&lt;/b&gt;</p>");
  });
  it("rejects unknown merge fields", () => {
    expect(prepareEmailHtml("<p>{{coupon}}</p>").errors.join()).toMatch(/coupon/);
  });
});

const base = { requestId: "10000000-0000-4000-8000-000000000009", to: "brand@example.com", subject: "Hello", html: "<p>Hi Jo</p>", approved: true as const };
describe("Required footer on custom HTML", () => {
  it("adds the opt-out line and mailing address on Gmail", () => {
    const { text, html } = decodeRaw(marketingRawEmail({ ...base }, { mailingAddress: "1 Main St" }));
    expect(html).toContain("1 Main St"); expect(html).toContain("Not interested?");
    expect(text).toContain(OPT_OUT_LINE); expect(text).toContain("Hi Jo");
  });
  it("omits the footer only for Known contact on Gmail", () => {
    const { text, html } = decodeRaw(marketingRawEmail({ ...base, knownContact: true }, { mailingAddress: "1 Main St" }));
    expect(html).not.toContain("1 Main St"); expect(text).not.toContain(OPT_OUT_LINE);
  });
  it("always includes unsubscribe and address on Campaign Monitor", () => {
    const input = campaignInput.parse({ clientId: "a".repeat(32), listId: "b".repeat(32), fromName: "Ana", fromEmail: "a@gravitypants.com", replyTo: "a@gravitypants.com", confirmationEmail: "a@gravitypants.com", subject: "Hi", html: "<p>News</p><script>x()</script>", mailingAddress: "1 Main St", permissionConfirmed: true });
    const doc = campaignHtml(input);
    expect(doc).toContain("<unsubscribe>Unsubscribe</unsubscribe>"); expect(doc).toContain("1 Main St"); expect(doc).not.toMatch(/<script/i);
    expect(doc).toMatch(/<body>[\s\S]*<\/body>/);
  });
  it("refuses per-person fields on list sends", () => {
    expect(campaignInput.safeParse({ clientId: "a".repeat(32), listId: "b".repeat(32), fromName: "Ana", fromEmail: "a@gravitypants.com", replyTo: "a@gravitypants.com", confirmationEmail: "a@gravitypants.com", subject: "Hi", html: "<p>Hi {{first_name}}</p>", permissionConfirmed: true }).success).toBe(false);
  });
});

describe("Approval and duplicate protection with custom HTML", () => {
  it("Gmail: a repeated request id never sends twice", async () => {
    let sends = 0; const claimed = new Set<string>();
    const deps = { claim: async () => { if (claimed.has(base.requestId)) return false; claimed.add(base.requestId); return true; }, send: async () => { sends++; return "id"; }, finish: async () => {} };
    expect((await deliverMarketingEmail(base, deps, { mailingAddress: "1 Main St" })).status).toBe("sent");
    expect((await deliverMarketingEmail(base, deps, { mailingAddress: "1 Main St" })).status).toBe("blocked");
    expect(sends).toBe(1);
  });
  it("Gmail: requires explicit approval", async () => {
    await expect(deliverMarketingEmail({ ...base, approved: false } as unknown as typeof base, { claim: async () => true, send: async () => "id", finish: async () => {} })).rejects.toThrow();
  });
  it("Campaign Monitor: a claimed review never sends twice", async () => {
    let sends = 0, claims = 0;
    const deps = { claim: async () => ++claims === 1, send: async () => { sends++; return "c".repeat(32); }, finish: async () => {} };
    const approval = { requestId: base.requestId, approved: true };
    expect((await deliverCampaign(approval, deps)).status).toBe("accepted");
    expect((await deliverCampaign(approval, deps)).status).toBe("blocked");
    expect(sends).toBe(1);
  });
});

describe("Template permissions", () => {
  it("denies non-staff", () => {
    expect(() => requireMarketingAdmin({ data: false, error: null })).toThrow();
  });
});
