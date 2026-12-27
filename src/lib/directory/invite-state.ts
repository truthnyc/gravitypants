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

export type InvitePageState = { brandStatus: string | null; slug: string | null; liveReels: number }

/**
 * The public page address part for an approved invitation, or null while the
 * page is not public yet. "Live" needs all three: the brand's recorded sharing
 * approval, a public brand page and at least one reel published on it.
 */
export function inviteLiveSlug(consent: boolean, page: InvitePageState | null): string | null {
  if (!consent || !page?.slug || page.brandStatus !== 'live' || page.liveReels < 1) return null
  return page.slug
}

/** Whether a tracked invitation should move to "On Aimanté": never a declined or drafted one. */
export function shouldMarkOnAimante(status: string, liveSlug: string | null): boolean {
  return !!liveSlug && ['sent', 'replied', 'accepted'].includes(status)
}
