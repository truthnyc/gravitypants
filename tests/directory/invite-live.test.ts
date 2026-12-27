import { describe, expect, it } from 'vitest'
import { inviteLiveSlug, shouldMarkOnAimante } from '@/lib/directory/invite-state'

describe('invitation live state', () => {
  const page = { brandStatus: 'live', slug: 'markys', liveReels: 1 }
  it('is live only with sharing approval, a public page and a published reel', () => {
    expect(inviteLiveSlug(true, page)).toBe('markys')
    expect(inviteLiveSlug(false, page)).toBeNull()
    expect(inviteLiveSlug(true, { ...page, brandStatus: 'draft' })).toBeNull()
    expect(inviteLiveSlug(true, { ...page, liveReels: 0 })).toBeNull()
    expect(inviteLiveSlug(true, null)).toBeNull()
  })
  it('moves an approved invitation to On Aimanté, never a declined or drafted one', () => {
    expect(shouldMarkOnAimante('accepted', 'markys')).toBe(true)
    expect(shouldMarkOnAimante('accepted', null)).toBe(false)
    expect(shouldMarkOnAimante('declined', 'markys')).toBe(false)
    expect(shouldMarkOnAimante('drafted', 'markys')).toBe(false)
  })
})
