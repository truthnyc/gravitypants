import { describe, expect, it } from "vitest";
import { summarizeInvitations, type InvitationStatsRow } from "../src/lib/stillframe/invitation-stats";

const row = (values: Partial<InvitationStatsRow>): InvitationStatsRow => ({ id: "invite", brand: "Brand", sent_at: "2026-12-04T12:00:00Z", sent_to: "brand@example.com", opened_at: null, open_count: 0, clicked_at: null, click_count: 0, ...values });
describe("Invitation email statistics", () => {
  it("counts repeated opens and clicks separately from unique invitations and rates", () => {
    const result = summarizeInvitations([row({ brand: "Convive", open_count: 14, click_count: 2 }), row({ open_count: 3 }), row({})]);
    expect(result).toEqual({ sent: 3, opened: 2, clicked: 1, opens: 17, clicks: 2, openRate: 2 / 3, clickRate: 1 / 3 });
  });
  it("excludes unsent drafts", () => {
    expect(summarizeInvitations([row({ sent_at: null, open_count: 14, click_count: 2 })])).toEqual({ sent: 0, opened: 0, clicked: 0, opens: 0, clicks: 0, openRate: 0, clickRate: 0 });
  });
  it("handles legacy tracking dates and missing counters", () => {
    expect(summarizeInvitations([row({ opened_at: "2026-12-05T12:00:00Z", clicked_at: "2026-12-05T13:00:00Z", open_count: null, click_count: null })])).toEqual({ sent: 1, opened: 1, clicked: 1, opens: 0, clicks: 0, openRate: 1, clickRate: 1 });
  });
  it("returns zero rates with no sent invitations", () => {
    expect(summarizeInvitations([]).openRate).toBe(0);
    expect(summarizeInvitations([]).clickRate).toBe(0);
  });
});