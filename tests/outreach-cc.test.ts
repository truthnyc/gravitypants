import { describe, expect, it } from "vitest";
import { ccError, deliverMarketingEmail, marketingFollowUpInput, marketingRawEmail, marketingSendInput, splitCc } from "../src/lib/stillframe/marketing-send";
import { outreachGreeting, outreachInput } from "../src/lib/stillframe/marketing";

const base = { requestId: "00000000-0000-4000-8000-000000000001", to: "jesse@example.com", subject: "A reel", body: "Hi Jesse and Blue,\n\nBrian", approved: true as const };
const decode = (raw: string) => new TextDecoder().decode(Uint8Array.from(atob(raw.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
const parts = (raw: string) => [...decode(raw).matchAll(/base64\r\n\r\n([A-Za-z0-9+/=\r\n]+?)\r\n--/g)].map((m) => decode((m[1] ?? "").replace(/\r\n/g, "")));

describe("Outreach Cc safeguards", () => {
  it("defaults Cc to empty and Known contact to false", () => {
    const parsed = marketingSendInput.parse(base);
    expect(parsed.cc).toEqual([]);
    expect(parsed.knownContact).toBe(false);
  });
  it("accepts up to five addresses and rejects six", () => {
    const cc = Array.from({ length: 5 }, (_, i) => `person${i}@example.com`);
    expect(marketingSendInput.parse({ ...base, cc }).cc).toHaveLength(5);
    expect(marketingSendInput.safeParse({ ...base, cc: [...cc, "six@example.com"] }).success).toBe(false);
  });
  it("validates every address and bounds each to 254 characters", () => {
    expect(marketingSendInput.safeParse({ ...base, cc: ["blue@example.com", "invalid"] }).success).toBe(false);
    expect(marketingSendInput.safeParse({ ...base, cc: [`${"a".repeat(245)}@example.com`] }).success).toBe(false);
    expect(ccError(splitCc("blue@example.com, invalid"), base.to)).toBe("Check the Cc address: invalid");
  });
  it("rejects line breaks before trimming for To and Cc", () => {
    for (const address of ["blue@example.com\r\n", "\nblue@example.com", "blue@example.com\r\nBcc: evil@example.com"]) {
      expect(marketingSendInput.safeParse({ ...base, cc: [address] }).success).toBe(false);
      expect(marketingSendInput.safeParse({ ...base, to: address }).success).toBe(false);
    }
  });
  it("deduplicates case-insensitively after trimming", () => {
    expect(marketingSendInput.parse({ ...base, cc: [" blue@example.com ", "BLUE@example.com"] }).cc).toEqual(["blue@example.com"]);
  });
  it("blocks To overlap before claiming or sending", async () => {
    let claims = 0, sends = 0;
    await expect(deliverMarketingEmail({ ...base, cc: ["JESSE@example.com"] }, { claim: async () => { claims++; return true; }, send: async () => { sends++; return "id"; }, finish: async () => {} })).rejects.toThrow();
    expect(claims).toBe(0); expect(sends).toBe(0);
  });
  it("places a single Cc header after To, with no header for empty Cc", () => {
    expect(decode(marketingRawEmail({ ...base, cc: ["blue@example.com", "other@example.com"] }))).toContain("To: jesse@example.com\r\nCc: blue@example.com, other@example.com\r\nSubject:");
    expect(decode(marketingRawEmail(base))).not.toContain("\r\nCc:");
  });
  it("preserves the original thread while allowing edited Cc on follow-ups", () => {
    const edited = marketingFollowUpInput.parse({ id: base.requestId, ...base, cc: ["new@example.com"] });
    const raw = decode(marketingRawEmail({ ...base, cc: edited.cc }, { inReplyTo: "<original@example.com>" }));
    expect(raw).toContain("Cc: new@example.com\r\n");
    expect(raw).toContain("In-Reply-To: <original@example.com>\r\nReferences: <original@example.com>");
  });
  it("omits opt-out and address from both MIME parts only for Known contact", () => {
    const warm = parts(marketingRawEmail({ ...base, knownContact: true }, { mailingAddress: "1 Main St" }));
    const cold = parts(marketingRawEmail(base, { mailingAddress: "1 Main St" }));
    expect(warm).toHaveLength(2); expect(cold).toHaveLength(2);
    for (const part of warm) { expect(part).not.toContain("no thanks"); expect(part).not.toContain("1 Main St"); expect(part).toContain("Brian"); }
    for (const part of cold) { expect(part).toContain("no thanks"); expect(part).toContain("1 Main St"); }
  });
  it("greets supplied Cc contact names without inventing names", () => {
    const input = outreachInput.parse({ website: "example.com", brand: "Convive", contact: "Jesse Warner-Levine", ccNames: ["Blue"] });
    expect(outreachGreeting(input.contact, input.ccNames)).toBe("Hi Jesse and Blue,");
    expect(outreachGreeting("Jesse", [])).toBe("Hi Jesse,");
    expect(outreachGreeting("", [])).toBe("Hi,");
  });
});
