import { describe, expect, it } from "vitest";
import { canEditOutreach, followUpDue, followUpSubject, outreachDraftEdit, outreachInput } from "../src/lib/stillframe/marketing";
import { marketingRawEmail, previewMedia, PREVIEW_MAX_BYTES, senderDisplay, wordCount } from "../src/lib/stillframe/marketing-send";

const decode = (raw: string) => new TextDecoder().decode(Uint8Array.from(atob(raw.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
const b64 = (s: string) => btoa(s);
const base = { requestId: "00000000-0000-4000-8000-000000000001", to: "brand@example.com", subject: "Your light", body: "Hi.\n\nMore.", brand: "aimante" as const, approved: true as const };
const day = 864e5;

describe("Brand outreach rules", () => {
  it("defaults to the Aimanté preview invitation", () => {
    expect(outreachInput.parse({ website: "example.com", brand: "X" }).offer).toBe("aimante_preview");
  });
  it("offers a follow-up only after 4 days, once, in a known thread", () => {
    const now = Date.now();
    const sent = (d: number) => new Date(now - d * day).toISOString();
    expect(followUpDue({ sent_at: sent(3.9), follow_up_sent_at: null, gmail_thread_id: "t" }, now)).toBe(false);
    expect(followUpDue({ sent_at: sent(4), follow_up_sent_at: null, gmail_thread_id: "t" }, now)).toBe(true);
    expect(followUpDue({ sent_at: sent(5), follow_up_sent_at: sent(1), gmail_thread_id: "t" }, now)).toBe(false);
    expect(followUpDue({ sent_at: sent(5), follow_up_sent_at: null, gmail_thread_id: null }, now)).toBe(false);
  });
  it("follow-up subject is Re: original, never doubled", () => {
    expect(followUpSubject("Your light")).toBe("Re: Your light");
    expect(followUpSubject("Re: Your light")).toBe("Re: Your light");
  });
  it("rejects preview files over 5 MB", () => {
    const big = "A".repeat(Math.ceil(PREVIEW_MAX_BYTES / 3) * 4 + 12);
    expect(previewMedia.safeParse({ name: "p.gif", type: "image/gif", data: big }).success).toBe(false);
    expect(previewMedia.safeParse({ name: "p.webp", type: "image/webp", data: "AAAA" }).success).toBe(false);
  });
  it("accepts a preview file at the 5 MB limit", () => {
    const atLimit = "A".repeat(Math.ceil(PREVIEW_MAX_BYTES / 3) * 4);
    expect(previewMedia.safeParse({ name: "p.gif", type: "image/gif", data: atLimit }).success).toBe(true);
  });
  it("sends from the first name plus brand", () => {
    expect(senderDisplay("Maya Chen", "aimante")).toBe("Maya from Aimanté");
    const mime = decode(marketingRawEmail(base, { fromEmail: "hello@gravitypants.com", senderName: "Maya Chen" }));
    expect(mime).toContain(`From: =?UTF-8?B?${btoa(unescape(encodeURIComponent("Maya from Aimanté")))}?= <hello@gravitypants.com>`);
  });
  it("puts a GIF inline and threads follow-ups", () => {
    const mime = decode(marketingRawEmail({ ...base, media: { name: "p.gif", type: "image/gif", data: b64("GIF89a") } }, { inReplyTo: "<a@gravitypants.com>" }));
    expect(mime).toContain("multipart/related");
    expect(mime).toContain("Content-ID: <preview-media>");
    expect(mime).toContain("In-Reply-To: <a@gravitypants.com>");
  });
  it("embeds PNG and JPEG images in the invitation instead of dropping them", () => {
    for (const [name, type, data] of [["boots.png", "image/png", b64("PNG")], ["boots.jpg", "image/jpeg", b64("JPEG")]] as const) {
      const mime = decode(marketingRawEmail({ ...base, media: { name, type, data } }));
      expect(mime).toContain("multipart/related");
      expect(mime).toContain(`Content-Type: ${type}; name="${name}"`);
      expect(mime).toContain("Content-ID: <preview-media>");
      expect(mime).toContain(`Content-Disposition: inline; filename="${name}"`);
    }
  });
  it("adds the opt-out line and mailing address to both parts", () => {
    const mime = decode(marketingRawEmail(base, { mailingAddress: "1 Main St" }));
    const parts = [...mime.matchAll(/base64\r\n\r\n([A-Za-z0-9+/=\r\n]+?)\r\n--/g)].map((m) => new TextDecoder().decode(Uint8Array.from(atob(m[1]!.replace(/\r\n/g, "")), (c) => c.charCodeAt(0))));
    expect(parts[0]).toContain("no thanks");
    expect(parts[0]).toContain("1 Main St");
    expect(parts[1]).toContain("1 Main St");
  });
  it("allows editing only an unsent invitation still marked Drafted", () => {
    expect(canEditOutreach({ status: "drafted", sent_at: null })).toBe(true);
    expect(canEditOutreach({ status: "drafted", sent_at: new Date().toISOString() })).toBe(false);
    expect(canEditOutreach({ status: "sent", sent_at: null })).toBe(false);
    expect(canEditOutreach({ status: "accepted", sent_at: null })).toBe(false);
  });
  it("validates saved draft content and a one-line subject", () => {
    const value = { id: crypto.randomUUID(), subject: "A reel for you", email: "Hi Ada,", dm: "Hi Ada" };
    expect(outreachDraftEdit.safeParse(value).success).toBe(true);
    expect(outreachDraftEdit.safeParse({ ...value, subject: "Hello\r\nBcc: other@example.com" }).success).toBe(false);
    expect(outreachDraftEdit.safeParse({ ...value, email: "" }).success).toBe(false);
  });
  it("counts words", () => { expect(wordCount("  one two\nthree ")).toBe(3); });
});
