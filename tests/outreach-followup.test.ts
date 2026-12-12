import { describe, expect, it, vi } from "vitest";
import { originalInvitation } from "../src/lib/stillframe/marketing-send.server";
import { marketingFollowUpInput, marketingRawEmail } from "../src/lib/stillframe/marketing-send";

const gateway = vi.hoisted(() => vi.fn());
vi.mock("../src/lib/ai/gateway.server", () => ({ gatewayMarketingText: gateway }));
import { draftFollowUp } from "../src/lib/stillframe/marketing.server";

const encoded = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const message = (id: string, body: string, labels = ["SENT"]) => ({ labelIds: labels, payload: {
  mimeType: "text/plain", headers: [{ name: "Message-ID", value: id }, { name: "Subject", value: "Your collection reel" }], body: { data: encoded(body) },
} });

describe("Invitation follow-up source", () => {
  it("requires explicit approval and makes original-reel reattachment optional", () => {
    const input = { id: "00000000-0000-4000-8000-000000000001", requestId: "00000000-0000-4000-8000-000000000002", body: "Please review the earlier reel.", approved: true };
    expect(marketingFollowUpInput.parse(input).includePreview).toBe(false);
    expect(marketingFollowUpInput.parse({ ...input, includePreview: true }).includePreview).toBe(true);
    expect(marketingFollowUpInput.safeParse({ ...input, includePreview: true, approved: false }).success).toBe(false);
  });
  it("reattaches the same reel bytes while retaining the original conversation", () => {
    const raw = marketingRawEmail({ requestId: "00000000-0000-4000-8000-000000000002", to: "brand@example.com", subject: "Re: Your reel", body: "Please review the earlier reel.", approved: true,
      media: { name: "original.mp4", type: "video/mp4", data: btoa("original-reel-bytes") } }, { inReplyTo: "<original>" });
    const mime = atob(raw.replace(/-/g, "+").replace(/_/g, "/"));
    expect(mime).toContain("In-Reply-To: <original>");
    expect(mime).toContain('filename="original.mp4"');
    expect(mime).toContain(btoa("original-reel-bytes"));
  });
  it("reads the exact original sent invitation rather than a later sent message or recipient reply", () => {
    const result = originalInvitation({ messages: [message("<reply>", "Please change it", ["INBOX"]), message("<later>", "Different offer"), message("<original>", "We made a reel from your collection. Nothing goes live unless you approve it.")] }, "<original>");
    expect(result.body).toBe("We made a reel from your collection. Nothing goes live unless you approve it.");
    expect(result.subject).toBe("Your collection reel");
  });
  it("prefers plain text, preserves Unicode and excludes attachment content", () => {
    const original = message("<original>", "");
    const payload = { ...original.payload, mimeType: "multipart/mixed", parts: [
      { mimeType: "text/html", body: { data: encoded("<p>HTML alternative</p>") } },
      { mimeType: "text/plain", body: { data: encoded("Your Aimanté preview is ready.") } },
      { mimeType: "text/plain", filename: "notes.txt", body: { data: encoded("Do not use this attachment as the invitation") } },
    ] };
    expect(originalInvitation({ messages: [{ ...original, payload }] }, "<original>")).toEqual({ subject: "Your collection reel", body: "Your Aimanté preview is ready.", hasAttachment: true });
  });
  it("reads HTML-only invitations as text", () => {
    const original = message("<original>", "<p>The preview is ready.</p>");
    expect(originalInvitation({ messages: [{ ...original, payload: { ...original.payload, mimeType: "text/html" } }] }, "<original>").body).toBe("The preview is ready.");
  });
  it("refuses a missing original instead of substituting another email", () => {
    expect(() => originalInvitation({ messages: [message("<different>", "Different offer")] }, "<original>")).toThrow("Couldn't find");
    expect(() => originalInvitation({ messages: [message("<original>", "Recipient content", ["INBOX"])] }, "<original>")).toThrow("Couldn't find");
  });
  it("refuses an empty original instead of inventing context", () => {
    expect(() => originalInvitation({ messages: [message("<original>", "")] }, "<original>")).toThrow("Couldn't read");
  });
  it("uses the recorded Gmail message id when Gmail replaced the RFC Message-ID", () => {
    const original = { ...message("<gmail-replaced>", "The reel was already made."), id: "gmail-original" };
    expect(originalInvitation({ messages: [message("<other>", "Other message"), original] }, "<our-original>", "gmail-original").body).toBe("The reel was already made.");
  });
  it("passes the actual sent subject, text and attachment state to follow-up generation", async () => {
    const original = { subject: "Your autumn collection", body: "We made a reel from your autumn collection. It's attached. Reply yes to approve it.", hasAttachment: true };
    gateway.mockResolvedValueOnce(JSON.stringify({ body: "Did you have a chance to look at the autumn collection reel?\n\nKenan" }));
    await draftFollowUp({ brand: "Example", contact: "Ada", offer: "try_app", sender: "Kenan Aktulun", original });
    const call = gateway.mock.calls[0];
    if (!call) throw new Error("No draft request was made");
    expect(JSON.parse(String(call[1]))).toEqual({ brand: "Example", contact: "Ada", originalEmail: original });
  });
});