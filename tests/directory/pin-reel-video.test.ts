import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ copy: vi.fn(), remove: vi.fn(), list: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: {
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { workspace_id: 'w' } }) }) }) }),
  storage: { from: () => mocks },
} }));
import { pinReelVideo } from '@/lib/directory/directory.server';
beforeEach(() => {
  vi.clearAllMocks();
  mocks.copy.mockResolvedValue({ error: null });
  mocks.list.mockImplementation(async (path: string) => ({ data: path === 'w/exports/a' ? [{ name: 'latest' }] : [{ name: 'reel.mp4' }] }));
});
describe('pinning a reel export', () => {
  it('copies to distinct revision paths without removing an approved file', async () => {
    const first = await pinReelVideo({}, 'w', 'a');
    const second = await pinReelVideo({}, 'w', 'a');
    expect(first).not.toBe(second);
    expect(first).toMatch(/^media:w\/directory\/a-.+\.mp4$/);
    expect(mocks.copy).toHaveBeenCalledWith('w/exports/a/latest/reel.mp4', first!.slice(6));
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it('leaves approved files untouched if a new copy fails', async () => {
    mocks.copy.mockResolvedValue({ error: { message: 'copy failed' } });
    await expect(pinReelVideo({}, 'w', 'a')).rejects.toThrow('copy failed');
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});