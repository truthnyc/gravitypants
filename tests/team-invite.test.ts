import { describe, it, expect } from "vitest";
import { adminTeamInviteInput, inviteErrorMessage } from "@/lib/stillframe/team-invite";

const id = "11111111-1111-4111-8111-111111111111";

describe("staff team invites", () => {
  it("accepts an editor or admin for any client and normalises the email", () => {
    expect(adminTeamInviteInput.parse({ id, email: " New.Person@Example.com ", role: "editor" }).email).toBe("new.person@example.com");
    expect(adminTeamInviteInput.parse({ id, email: "a@b.co", role: "admin" }).role).toBe("admin");
  });
  it("never lets staff hand out the owner role", () => {
    expect(() => adminTeamInviteInput.parse({ id, email: "a@b.co", role: "owner" })).toThrow();
  });
  it("keeps the plan's seat limit and the one-team rule for staff invites", () => {
    expect(inviteErrorMessage("No seats left on this plan")).toContain("No seats left");
    expect(inviteErrorMessage("Already a member of another team")).toContain("another team");
  });
});
