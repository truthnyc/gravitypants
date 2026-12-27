import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ from: vi.fn(), strict: vi.fn(), invite: vi.fn() }))
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate: (data: unknown) => unknown = (data) => data
  const chain: any = { middleware: () => chain, inputValidator: (fn: typeof validate) => { validate = fn; return chain }, handler: (fn: any) => (input: any) => fn({ ...input, data: validate(input.data) }) }
  return chain
} }))
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }))
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from } }))
vi.mock('@/lib/directory/application-limit.server', () => ({ allowBrandRequest: mocks.strict, allowInviteCheck: mocks.invite, isTestInviteRequest: () => true }))
import { submitBrandApplication } from '../../src/lib/directory/applications.functions'

const token = 'a'.repeat(32)
const base = { name: 'Jane Smith', email: 'jane@example.com', brand: "Marky's", website: 'https://markys.com', category: 'Crafts & Making', description: 'Independent food products made with care.', moods: ['cozy'], logo: null }
function query(result: unknown) {
  const chain: any = { select: () => chain, eq: () => chain, not: () => chain, is: () => chain, limit: () => Promise.resolve(result), maybeSingle: () => Promise.resolve(result), then: (resolve: any) => Promise.resolve(result).then(resolve) }
  return chain
}
const submit = (data: object) => (submitBrandApplication as any)({ data })
beforeEach(() => {
  vi.clearAllMocks()
  mocks.from.mockImplementation((table: string) => {
    if (table === 'brand_requests') return query({ data: [{ id: 'application-id', outreach_id: 'invite-id', status: 'approved' }], error: null })
    if (table === 'directory_brands') return query({ data: [{ website_url: 'https://markys.com' }], error: null })
    return query({ data: { id: 'invite-id', website: 'https://markys.com', status: 'accepted', rights_confirmed_at: null }, error: null })
  })
})
describe('submission limits', () => {
  it('lets an invited brand approve after the open application limit is used up', async () => {
    mocks.strict.mockResolvedValue(false); mocks.invite.mockResolvedValue(true)
    await expect(submit({ ...base, invite: token, rightsConfirmed: true })).resolves.toEqual({ ok: true })
    expect(mocks.strict).not.toHaveBeenCalled()
  })
  it('still stops an invitation link after too many attempts', async () => {
    mocks.invite.mockResolvedValue(false)
    await expect(submit({ ...base, invite: token, rightsConfirmed: true })).resolves.toEqual({ error: 'Too many attempts. Please try again in an hour.' })
    expect(mocks.from).not.toHaveBeenCalled()
  })
  it('keeps the strict hourly limit for applications without an invitation', async () => {
    mocks.strict.mockResolvedValue(false); mocks.invite.mockResolvedValue(true)
    await expect(submit(base)).resolves.toEqual({ error: 'Too many submissions. Please try again in an hour.' })
    expect(mocks.invite).not.toHaveBeenCalled()
    expect(mocks.from).not.toHaveBeenCalled()
  })
})
