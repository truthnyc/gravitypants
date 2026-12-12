import { describe, expect, it } from "vitest";
import { canApproveFollowUpReview } from "../src/components/admin/follow-up-review";

const ready = { reviewing: true, previewReady: true, sending: false, body: "Please review the earlier reel.", ccError: "" };
describe("Follow-up preview before approval", () => {
  it("does not allow approval from the editing screen", () => {
    expect(canApproveFollowUpReview({ ...ready, reviewing: false })).toBe(false);
  });
  it("requires the email and selected reel preview to finish loading", () => {
    expect(canApproveFollowUpReview({ ...ready, previewReady: false })).toBe(false);
    expect(canApproveFollowUpReview(ready)).toBe(true);
  });
  it("keeps sending and invalid messages blocked", () => {
    expect(canApproveFollowUpReview({ ...ready, sending: true })).toBe(false);
    expect(canApproveFollowUpReview({ ...ready, body: " " })).toBe(false);
    expect(canApproveFollowUpReview({ ...ready, ccError: "Invalid address" })).toBe(false);
  });
});