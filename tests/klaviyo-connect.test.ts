import { describe, expect, it } from "vitest";
import { klaviyoCheckProblem, klaviyoKeyProblem } from "@/lib/stillframe/klaviyo-connect";

describe("Klaviyo connection reasons", () => {
  it("accepts a private key, with or without surrounding spaces", () => {
    expect(klaviyoKeyProblem("pk_0123456789abcdef0123456789abcdef01")).toBeNull();
    expect(klaviyoKeyProblem("  pk_0123456789abcdef0123456789abcdef01\n")).toBeNull();
    expect(klaviyoKeyProblem("pk_AbC123_0123456789abcdef0123456789")).toBeNull();
  });
  it("says when the public key was pasted instead", () => {
    expect(klaviyoKeyProblem("AbC123")).toMatch(/public key/);
  });
  it("says when the text is not a private key or is broken", () => {
    expect(klaviyoKeyProblem("")).toMatch(/Paste/);
    expect(klaviyoKeyProblem("sk_live_1234567890")).toMatch(/start with pk_/);
    expect(klaviyoKeyProblem("pk_0123456789 abcdef")).toMatch(/space or line break/);
    expect(klaviyoKeyProblem("pk_123")).toMatch(/incomplete/);
  });
  it("gives a different reason for each Klaviyo answer", () => {
    expect(klaviyoCheckProblem(401)).toMatch(/didn't recognise that key/);
    expect(klaviyoCheckProblem(403)).toMatch(/missing a permission/);
    expect(klaviyoCheckProblem(429)).toMatch(/busy/);
    expect(klaviyoCheckProblem(503)).toMatch(/having trouble/);
    expect(klaviyoCheckProblem(400)).toMatch(/\(400\)/);
  });
});
