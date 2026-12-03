/** Which version of the Aimanté join page an invite token should show. */
export type InviteView = 'apply' | 'invite' | 'approved'

export type InviteRowState = { found: boolean; applied: boolean }

/**
 * A token we have never seen goes to the standard application page. A token that
 * was used (the brand already approved) must not send the brand back to the
 * "Apply to join" marketing page: they already did that, so they see the
 * approved state instead.
 */
export function inviteViewFor(row: InviteRowState | null): InviteView {
  if (!row?.found) return 'apply'
  return row.applied ? 'approved' : 'invite'
}
