import { describe, expect, it } from "vitest";
import { inviteViewFor } from "@/lib/directory/invite-state";

describe("inviteViewFor", () => {
  it("sends an unknown token to the standard application page", () => {
    expect(inviteViewFor(null)).toBe("apply");
    expect(inviteViewFor({ found: false, applied: false })).toBe("apply");
  });
  it("shows the invite version for a fresh token", () => {
    expect(inviteViewFor({ found: true, applied: false })).toBe("invite");
  });
  it("shows the approved version, not the apply page, once the brand has used the link", () => {
    expect(inviteViewFor({ found: true, applied: true })).toBe("approved");
  });
});
