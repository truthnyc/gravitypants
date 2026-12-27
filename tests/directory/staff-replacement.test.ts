import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ latest: vi.fn() }));
vi.mock('@/lib/directory/directory.server', () => ({ findLatestVideo: mocks.latest }));
import { latestStaffReplacement, replaceStaffReel } from '@/lib/directory/staff-replacement.server';

function fixture(overrides = {}) {
  const reel = { id: 'r', ad_id: 'a', status: 'live', video_url: 'media:project/directory/old.mp4', pending_status: 'none', projects: { workspace_id: 'project' }, ...overrides };
  const update = vi.fn();
  const copy = vi.fn().mockResolvedValue({ error: null });
  const remove = vi.fn();
  const chain: any = { select: vi.fn(() => chain), eq: vi.fn(() => chain), is: vi.fn(() => chain), neq: vi.fn(() => chain), single: vi.fn(async () => ({ data: reel })), maybeSingle: vi.fn(async () => ({ data: { id: 'r' } })), update: update.mockImplementation(() => chain) };
  const sb = { from: vi.fn(() => chain), storage: { from: vi.fn(() => ({ copy, remove })) } };
  return { sb, reel, chain, update, copy, remove };
}
beforeEach(() => mocks.latest.mockResolvedValue('media:project/exports/a/new/reel.mp4'));
describe('staff replacement of an editorial reel', () => {
  it('uses the original project workspace rather than editorial ownership', async () => {
    const f = fixture();
    await latestStaffReplacement(f.sb, 'r');
    expect(mocks.latest).toHaveBeenCalledWith(f.sb, 'project', 'a');
  });
  it('copies the reviewed MP4 to a unique path, retains old files and clears old clips', async () => {
    const f = fixture();
    const result = await replaceStaffReel(f.sb, 'r', 'media:project/exports/a/new/reel.mp4', f.reel.video_url);
    expect(f.copy).toHaveBeenCalledWith('project/exports/a/new/reel.mp4', result.video.slice(6));
    expect(result.video).toMatch(/^media:project\/directory\/a-.+\.mp4$/);
    expect(f.update).toHaveBeenCalledWith(expect.objectContaining({ video_url: result.video, preview_url: null, pending_video_url: null }));
    for (const key of ['poster_url', 'brand_id', 'title', 'status']) expect(f.update.mock.calls[0]![0]).not.toHaveProperty(key);
    expect(f.remove).not.toHaveBeenCalled();
  });
  it('leaves the live row untouched if copying fails', async () => {
    const f = fixture(); f.copy.mockResolvedValue({ error: { message: 'failed' } });
    await expect(replaceStaffReel(f.sb, 'r', 'media:project/exports/a/new/reel.mp4', f.reel.video_url)).rejects.toThrow('live reel is unchanged');
    expect(f.update).not.toHaveBeenCalled();
  });
  it.each([{ status: 'hidden' }, { pending_status: 'in_review' }, { ad_id: null }])('blocks unsafe replacement: %j', async (overrides) => {
    const f = fixture(overrides);
    await expect(latestStaffReplacement(f.sb, 'r')).rejects.toThrow();
    expect(f.copy).not.toHaveBeenCalled();
  });
  it('requires an exported MP4', async () => {
    mocks.latest.mockResolvedValue(null);
    await expect(latestStaffReplacement(fixture().sb, 'r')).rejects.toThrow('Export an MP4');
  });
  it('refuses a different latest export or live version from the reviewed ones', async () => {
    const f = fixture();
    await expect(replaceStaffReel(f.sb, 'r', 'media:project/exports/a/older/reel.mp4', f.reel.video_url)).rejects.toThrow('changed');
    await expect(replaceStaffReel(f.sb, 'r', 'media:project/exports/a/new/reel.mp4', 'media:other.mp4')).rejects.toThrow('changed');
    expect(f.copy).not.toHaveBeenCalled();
  });
  it('does not report success when a concurrent change prevents the guarded update', async () => {
    const f = fixture(); f.chain.maybeSingle.mockResolvedValue({ data: null });
    await expect(replaceStaffReel(f.sb, 'r', 'media:project/exports/a/new/reel.mp4', f.reel.video_url)).rejects.toThrow('changed during review');
    expect(f.chain.eq).toHaveBeenCalledWith('video_url', f.reel.video_url);
    expect(f.chain.neq).toHaveBeenCalledWith('pending_status', 'in_review');
  });
});
