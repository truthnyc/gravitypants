import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ from: vi.fn(), update: vi.fn(), insert: vi.fn(), mail: vi.fn(), allow: vi.fn(), test: vi.fn(), filters: [] as unknown[][] }))
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  let validate: (data: unknown) => unknown = (data) => data
  const chain: any = { middleware: () => chain, inputValidator: (fn: typeof validate) => { validate = fn; return chain }, handler: (fn: any) => (input: any) => fn({ ...input, data: validate(input.data) }) }
  return chain
} }))
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }))
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from } }))
vi.mock('@/lib/directory/application-limit.server', () => ({ allowBrandRequest: mocks.allow, allowInviteCheck: mocks.allow, isTestInviteRequest: mocks.test }))
vi.mock('@/lib/email-templates/send-email', () => ({ sendTemplateEmail: mocks.mail }))
vi.mock('@/lib/stillframe/marketing-send.server', () => ({ marketingSender: async () => ({ email: 'hello@gravitypants.com' }) }))
import { getInvitePrefill, submitBrandApplication } from '../../src/lib/directory/applications.functions'
import { RIGHTS_WORDING_VERSION } from '../../src/lib/directory/reel-claim'

const token = 'a'.repeat(32)
const input = { name: 'Jane Smith', email: 'jane@example.com', brand: "Marky's", website: 'https://markys.com', category: 'Crafts & Making', description: 'Independent food products made with care.', moods: ['cozy'], logo: null, invite: token, rightsConfirmed: true }
let invite: any
let application: any
let writeResult: any
let inviteError: any
let recheck: any
function query(result: unknown) {
  const chain: any = { select: () => chain, eq: (...args: unknown[]) => { mocks.filters.push(args); return chain }, not: () => chain, is: (...args: unknown[]) => { mocks.filters.push(args); return chain }, limit: () => Promise.resolve(result), maybeSingle: () => Promise.resolve(result), then: (resolve: any) => Promise.resolve(result).then(resolve) }
  return chain
}
const submit = (data = input) => (submitBrandApplication as any)({ data })
beforeEach(() => {
  vi.clearAllMocks(); mocks.filters.length = 0
  mocks.allow.mockResolvedValue(true); mocks.test.mockReturnValue(false)
  invite = { id: 'invite-id', website: 'https://www.markys.com', status: 'accepted', rights_confirmed_at: null }
  application = { id: 'application-id', outreach_id: 'invite-id', status: 'approved' }
  writeResult = { data: { id: 'invite-id' }, error: null }; inviteError = null; recheck = null
  mocks.from.mockImplementation((table: string) => {
    if (table === 'brand_requests') return { ...query({ data: [application], error: null }), insert: mocks.insert }
    if (table === 'directory_brands') return query({ data: [{ website_url: 'https://markys.com' }], error: null })
    const chain = query({ data: recheck ?? invite, error: inviteError })
    chain.update = (patch: unknown) => { mocks.update(patch); return query(writeResult) }
    return chain
  })
})
describe('existing invitation consent', () => {
  it('keeps the approval form available when a legacy applied timestamp has no consent', async () => {
    invite.applied_at = '2026-12-01'
    const result = await (getInvitePrefill as any)({ data: { token, test: true } })
    expect(result.alreadyApproved).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
  })
  it('shows an already-approved invitation only when sharing consent is recorded', async () => {
    invite.rights_confirmed_at = '2026-12-27'
    const result = await (getInvitePrefill as any)({ data: { token, test: true } })
    expect(result.alreadyApproved).toBe(true)
    expect(mocks.update).not.toHaveBeenCalled()
  })
  it('records live consent on the existing invitation without another application or email', async () => {
    await expect(submit()).resolves.toEqual({ ok: true })
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ rights_confirmed_email: input.email, rights_wording_version: RIGHTS_WORDING_VERSION, rights_confirmed_at: expect.any(String), status: 'accepted' }))
    expect(mocks.filters).toContainEqual(['invite_token', token])
    expect(mocks.filters).toContainEqual(['rights_confirmed_at', null])
    expect(mocks.insert).not.toHaveBeenCalled(); expect(mocks.mail).not.toHaveBeenCalled()
    expect(mocks.from.mock.calls.every(([table]) => ['brand_requests', 'directory_brands', 'brand_outreach'].includes(table))).toBe(true)
    expect(application.status).toBe('approved')
  })
  it('also reuses a pending linked application', async () => { application.status = 'pending'; await expect(submit()).resolves.toEqual({ ok: true }); expect(mocks.insert).not.toHaveBeenCalled() })
  it('does not overwrite consent on repeat approval', async () => { invite.rights_confirmed_at = '2026-12-01'; await expect(submit()).resolves.toEqual({ ok: true }); expect(mocks.update).not.toHaveBeenCalled() })
  it.each(['host', 'flag'])('never records consent in %s test mode', async (mode) => { mocks.test.mockReturnValue(mode === 'host'); await expect(submit({ ...input, test: mode === 'flag' } as typeof input)).resolves.toEqual({ ok: true }); expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.insert).not.toHaveBeenCalled(); expect(mocks.mail).not.toHaveBeenCalled() })
  it('requires the sharing checkbox', () => { expect(() => submit({ ...input, rightsConfirmed: false })).toThrow('Tick the box'); expect(mocks.from).not.toHaveBeenCalled() })
  it.each(['unknown', 'other website'])('rejects %s invitations', async (mode) => { if (mode === 'unknown') invite = null; else invite.website = 'https://convivewines.com'; expect(await submit()).toHaveProperty('error'); expect(mocks.update).not.toHaveBeenCalled() })
  it.each(['unlinked', 'declined'])('does not bypass %s applications', async (mode) => { if (mode === 'unlinked') application.outreach_id = null; else application.status = 'declined'; expect(await submit()).toHaveProperty('error'); expect(mocks.update).not.toHaveBeenCalled() })
  it('surfaces a failed consent write', async () => { writeResult = { data: null, error: { message: 'failed' } }; expect(await submit()).toHaveProperty('error'); expect(mocks.insert).not.toHaveBeenCalled() })
  it('does not claim success when no consent was stored', async () => { writeResult = { data: null, error: null }; expect(await submit()).toHaveProperty('error') })
  it('allows a concurrent approval only when consent is verified', async () => { writeResult = { data: null, error: null }; recheck = { ...invite, rights_confirmed_at: '2026-12-27' }; await expect(submit()).resolves.toEqual({ ok: true }) })
  it('preserves onboarded status', async () => { invite.status = 'onboarded'; await submit(); expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'onboarded' })) })
  it('fails closed when the invitation lookup fails', async () => { inviteError = { message: 'unavailable' }; expect(await submit()).toHaveProperty('error'); expect(mocks.update).not.toHaveBeenCalled() })
})