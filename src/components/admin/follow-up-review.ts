export function canApproveFollowUpReview(input: { reviewing: boolean; previewReady: boolean; sending: boolean; body: string; ccError: string }) {
  return input.reviewing && input.previewReady && !input.sending && !!input.body.trim() && !input.ccError;
}