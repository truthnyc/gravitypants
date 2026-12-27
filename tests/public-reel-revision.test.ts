import { afterEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ createFileRoute: () => (options: unknown) => options }));
vi.mock('@/lib/site/reels.functions', () => ({ listSiteReels: mocks.list }));
import { Route } from '@/routes/api/public/reel.$id.$kind';
const get = (Route as unknown as { server: { handlers: { GET: (input: { params: { id: string; kind: string }; request: Request }) => Promise<Response> } } }).server.handlers.GET;
afterEach(() => vi.unstubAllGlobals());
describe('permanent public reel media address', () => {
  it('resolves a newly approved revision on the next request instead of caching the old video for an hour', async () => {
    const fetch = vi.fn(async (url: string) => new Response(url, { headers: { 'content-type': 'video/mp4' } }));
    vi.stubGlobal('fetch', fetch);
    mocks.list.mockResolvedValueOnce([{ id: 'r', video: 'https://example.com/first.mp4' }])
      .mockResolvedValueOnce([{ id: 'r', video: 'https://example.com/approved.mp4' }]);
    const input = { params: { id: 'r', kind: 'video' }, request: new Request('https://example.com/api/public/reel/r/video') };
    const first = await get(input); const approved = await get(input);
    expect(await first.text()).toBe('https://example.com/first.mp4');
    expect(await approved.text()).toBe('https://example.com/approved.mp4');
    expect(approved.headers.get('cache-control')).toBe('public, max-age=0, s-maxage=0, must-revalidate');
  });
});