import { describe, expect, it } from 'vitest';
import { approvedReelMedia, reelMediaPath, reelPosterSize } from '@/lib/directory/published-media';

describe('published reel media', () => {
  it('promotes the exact reviewed file and clears the old preview clip', () => {
    const reviewed = 'media:w/directory/a-revision-pending.mp4';
    expect(approvedReelMedia({ status: 'live', pending_status: 'in_review', pending_video_url: reviewed })).toEqual({ video_url: reviewed, preview_url: null, pending_status: 'none', pending_video_url: null, pending_submitted_at: null, pending_note: null });
  });
  it.each([
    { status: 'private', pending_status: 'in_review', pending_video_url: 'media:w/new.mp4' },
    { status: 'live', pending_status: 'none', pending_video_url: 'media:w/new.mp4' },
    { status: 'live', pending_status: 'in_review', pending_video_url: null },
  ])('does not promote a missing, private or unsubmitted replacement', (reel) => {
    expect(() => approvedReelMedia(reel)).toThrow('waiting for approval');
  });
  it('keeps portrait posters at the full exported resolution', () => {
    expect(reelPosterSize(1080, 1350)).toEqual({ width: 1080, height: 1350 });
    expect(reelPosterSize(1080, 1920)).toEqual({ width: 1080, height: 1920 });
  });
  it('keeps landscape posters at the full exported resolution', () => {
    expect(reelPosterSize(1920, 1080)).toEqual({ width: 1920, height: 1080 });
  });
  it.each(['poster', 'video', 'pending'] as const)('gives each %s revision a different address outside export cleanup', (kind) => {
    const old = reelMediaPath('w', 'a', 'first', kind);
    const next = reelMediaPath('w', 'a', 'second', kind);
    expect(next).not.toBe(old);
    expect(next).toBe(`w/directory/a-second${kind === 'pending' ? '-pending' : ''}.${kind === 'poster' ? 'jpg' : 'mp4'}`);
    expect(next).not.toContain('/exports/');
  });
});