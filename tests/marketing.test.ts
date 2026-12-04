import { describe, expect, it } from "vitest";
import { marketingRange, outreachInput, publicWebsite, requireMarketingAdmin } from "../src/lib/stillframe/marketing";
import { deliverMarketingEmail, marketingEmailHtml, marketingRawEmail, marketingSendInput } from "../src/lib/stillframe/marketing-send";

describe("Marketing Hub safeguards", () => {
  it("requires a verified staff role", () => {
    expect(() => requireMarketingAdmin({ data: false, error: null })).toThrow();
    expect(() => requireMarketingAdmin({ data: true, error: new Error() })).toThrow();
    expect(() => requireMarketingAdmin({ data: true, error: null })).not.toThrow();
  });
  it("rejects private or credential-bearing website inputs", () => {
    for (const value of ["http://localhost", "https://127.0.0.1", "https://[::1]", "https://user:pass@shop.com", "https://shop.internal", "https://shop.com:8080", "https://127.0.0.1.nip.io"]) expect(publicWebsite.safeParse(value).success).toBe(false);
    expect(publicWebsite.parse("purlsoho.com")).toBe("https://purlsoho.com");
  });
  it("bounds staff notes before generation", () => {
    expect(outreachInput.safeParse({ website: "purlsoho.com", brand: "Purl Soho", offer: "try_app", notes: "a".repeat(2001) }).success).toBe(false);
  });
  it("includes seven whole UTC dates, ending with today", () => {
    expect(marketingRange(7, new Date("2026-11-07T17:48:00Z"))).toEqual({ from: "2026-11-01T00:00:00.000Z", to: "2026-11-08T00:00:00.000Z" });
  });
});

const invitation = { requestId: "10000000-0000-4000-8000-000000000001", to: "brand@example.com", subject: "Invitation à Aimanté", body: "Hello — a personal invitation.", approved: true as const };

describe("Approved Marketing Hub sending", () => {
  it("requires explicit approval before calling delivery", async () => {
    let sends = 0;
    await expect(deliverMarketingEmail({ ...invitation, approved: false } as unknown as typeof invitation, { claim: async () => true, send: async () => { sends++; return "id"; }, finish: async () => {} })).rejects.toThrow();
    expect(sends).toBe(0);
  });
  it("accepts exactly one recipient and rejects injected headers", () => {
    expect(marketingSendInput.safeParse({ ...invitation, to: "a@example.com,b@example.com" }).success).toBe(false);
    expect(marketingSendInput.safeParse({ ...invitation, subject: "Hello\r\nBcc: other@example.com" }).success).toBe(false);
    expect(marketingSendInput.safeParse(invitation).success).toBe(true);
  });
  it("sends once and blocks concurrent or repeated attempts sharing the approval ID", async () => {
    let claimed = false, sends = 0;
    const deps = { claim: async () => { if (claimed) return false; claimed = true; return true; }, send: async () => { sends++; return "gmail-id"; }, finish: async () => {} };
    const results = await Promise.all([deliverMarketingEmail(invitation, deps), deliverMarketingEmail(invitation, deps)]);
    expect(results.map((r) => r.status).sort()).toEqual(["blocked", "sent"]);
    expect(sends).toBe(1);
  });
  it("does not retry uncertain provider outcomes", async () => {
    let sends = 0;
    const results: string[] = [];
    const result = await deliverMarketingEmail(invitation, { claim: async () => true, send: async () => { sends++; throw new Error("timeout"); }, finish: async (status) => { results.push(status); } });
    expect(result.status).toBe("unknown"); expect(sends).toBe(1); expect(results).toEqual(["unknown"]);
  });
  it("encodes the approved recipient, unicode subject and exact body safely", () => {
    const raw = marketingRawEmail(invitation);
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(raw.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
    expect(decoded).toContain("To: brand@example.com\r\n");
    expect(decoded).toContain("Subject: =?UTF-8?B?");
    expect(decoded).toContain("multipart/alternative");
    expect(decoded).toContain("Content-Type: text/html; charset=UTF-8");
  });
  it("styles Aimanté invitations with the Aimanté letterhead and Gravity Pants ones with the logo", () => {
    expect(marketingEmailHtml("Hi <b>", "aimante")).toContain("Aimant&#233;");
    expect(marketingEmailHtml("Hi <b>", "aimante")).toContain("Hi &lt;b&gt;");
    expect(marketingEmailHtml("Hi", "gravitypants")).toContain("gravity-pants-logo.png");
  });
  it("turns bracket links into safe anchors showing their text", () => {
    const html = marketingEmailHtml('Visit [Aimanté](https://aimante.co/?utm_source=brand_outreach&utm_medium=email).', "aimante");
    expect(html).toContain('<a href="https://aimante.co/?utm_source=brand_outreach&amp;utm_medium=email"');
    expect(html).toContain(">Aimanté</a>");
    expect(html).not.toContain("[Aimanté]");
  });
  it("escapes bracket-link labels and keeps plain URLs linked", () => {
    const html = marketingEmailHtml('See [<unsafe>](https://aimante.co/) and https://aimante.co/?utm_source=brand_outreach', "aimante");
    expect(html).toContain(">&lt;unsafe&gt;</a>");
    expect(html).toContain('href="https://aimante.co/?utm_source=brand_outreach"');
    expect(html).toContain(">aimante.co</a>");
  });
});
describe("invitation tracking", async () => {
  const { marketingEmailHtml, trackedClickUrl, isTrackableUrl } = await import("../src/lib/stillframe/marketing-send");
  const { earliestReply } = await import("../src/lib/stillframe/marketing-send.server");
  const t = { base: "https://gravitypants.com", id: "11111111-1111-4111-8111-111111111111" };
  it("routes our own links through the click tracker and adds an open pixel", () => {
    const html = marketingEmailHtml("See https://aimante.co/?utm_source=brand_outreach", "aimante", "", { tracking: t });
    expect(html).toContain(`/api/public/outreach/click/${t.id}?to=${encodeURIComponent("https://aimante.co/?utm_source=brand_outreach")}`.replace(/&/g, "&amp;"));
    expect(html).toContain(`/api/public/outreach/open/${t.id}.gif`);
  });
  it("never redirects to other sites", () => {
    expect(isTrackableUrl("https://evil.example/")).toBe(false);
    expect(trackedClickUrl(t, "https://brand.com/")).toBe("https://brand.com/");
  });
  it("counts only messages from someone else as a reply", () => {
    const msg = (from: string, ms: number, labels: string[] = []) => ({ internalDate: String(ms), labelIds: labels, payload: { headers: [{ name: "From", value: from }] } });
    expect(earliestReply({ messages: [msg("Ana <hello@gravitypants.com>", 1, ["SENT"])] }, "hello@gravitypants.com")).toBeNull();
    expect(earliestReply({ messages: [msg("hello@gravitypants.com", 1, ["SENT"]), msg("Kate <kate@brand.com>", 2000)] }, "hello@gravitypants.com")).toBe(new Date(2000).toISOString());
  });
});

import { marketingEmailHtml as htmlWithInvite, inviteUrl } from "../src/lib/stillframe/marketing-send";
describe("Approve my reel button", () => {
  const body = "Hi Kenan,\n\nI'm Brian.\n\nWe made you a reel. It's attached. Nothing goes live unless you approve it.\n\nWant me to add it?";
  it("links only by token, never email or row id", () => {
    expect(inviteUrl("abc123abc123abc123abc123")).toBe("https://aimante.co/join?invite=abc123abc123abc123abc123&utm_source=brand_outreach&utm_medium=email#apply");
  });
  it("puts the button right under the attached-reel paragraph for Aimanté", () => {
    const h = htmlWithInvite(body, "aimante", "", { inviteToken: "abc123abc123abc123abc123" });
    expect(h).toContain("View &amp; approve the reel");
    expect(h.indexOf("attached")).toBeLessThan(h.indexOf("approve the reel"));
    expect(h.indexOf("approve the reel")).toBeLessThan(h.indexOf("Want me to add it"));
  });
  it("never adds the button to Gravity Pants emails", () => {
    expect(htmlWithInvite(body, "gravitypants", "", { inviteToken: "abc123abc123abc123abc123" })).not.toContain("approve the reel");
  });
});

import { isYesReply } from "../src/lib/stillframe/marketing-send.server";
describe("yes reply approval", () => {
  it("treats a reply starting with yes as approval", () => {
    expect(isYesReply("Yes! Please add it")).toBe(true);
    expect(isYesReply("'yes'")).toBe(true);
  });
  it("does not treat other replies as approval", () => {
    expect(isYesReply("Not yet, could you change the images")).toBe(false);
    expect(isYesReply("No thanks")).toBe(false);
  });
});

import { cleanBrandDescription, onboardingPrefill } from "../src/lib/stillframe/marketing";
describe("brand description", () => {
  it("rejects text that mentions reels, previews, outreach, Aimanté or Gravity Pants", () => {
    expect(cleanBrandDescription("A free reel preview for Marsèll.")).toBe("");
    expect(cleanBrandDescription("Listed on Aimanté soon.")).toBe("");
    expect(cleanBrandDescription("Made with Gravity Pants.")).toBe("");
  });
  it("keeps a plain brand description within 300 characters", () => {
    expect(cleanBrandDescription("Marsèll makes handcrafted Italian footwear.")).toBe("Marsèll makes handcrafted Italian footwear.");
    expect(cleanBrandDescription("word ".repeat(100)).length).toBeLessThanOrEqual(300);
  });
  it("onboarding never falls back to the research summary", () => {
    expect(onboardingPrefill({ brand: "X", website: "https://x.com", brand_description: null }, 300).description).toBe("");
  });
});

import { socialProofBrands } from "../src/lib/stillframe/marketing";
import { attachedParagraphIndex } from "../src/lib/stillframe/marketing-send";
describe("Invitation social proof", () => {
  const peers = [{ name: "Marsèll", website_url: "https://marsell.it" }, { name: "Agnona", website_url: null }, { name: "Aro Shoes", website_url: null }, { name: "Truth NYC", website_url: null }, { name: "Extra", website_url: null }];
  it("names at most 3 brands and never the recipient", () => {
    expect(socialProofBrands(peers, { brand: "marsèll", website: "https://www.marsell.it" })).toEqual(["Agnona", "Aro Shoes", "Truth NYC"]);
  });
  it("names none when fewer than 2 live brands remain", () => {
    expect(socialProofBrands([peers[0]!, peers[1]!], { brand: "Agnona", website: "https://agnona.com" })).toEqual([]);
  });
  it("puts the approve button above the brand reply line", () => {
    expect(attachedParagraphIndex(["Hi A,", "It's for Aimanté.", "Or just reply 'yes'."])).toBe(1);
  });
});
