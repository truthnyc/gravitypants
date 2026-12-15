import { z } from "zod";

/** Staff invite to a client's team. Same roles a client's own owner can hand out. */
export const adminTeamInviteInput = z.object({
  id: z.string().uuid(),
  email: z.string().trim().toLowerCase().email("That email address doesn't look right."),
  role: z.enum(["admin", "editor"]),
});

/** Plain words for the seat and one-team rules the database enforces on every invite, staff included. */
export function inviteErrorMessage(dbMessage: string): string {
  if (dbMessage.includes("another team")) return "That person already belongs to another team. Someone can only be on one team at a time.";
  if (dbMessage.includes("No seats left")) return "No seats left on this client's plan. Give them a plan with more seats or remove someone first.";
  return "Couldn't create the invite. Please try again.";
}
