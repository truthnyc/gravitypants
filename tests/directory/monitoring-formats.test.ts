import { describe, expect, it } from 'vitest';
import { loadEnv } from 'vite';
const env = loadEnv('test', process.cwd(), 'VITE_');
// Stored website format codes and the ratio the Directory must report for each. Checks every published
// website reel the Directory shows, so the test holds whichever formats currently exist.
const EXPECTED: Record<string, string> = { '916': '9x16', '45': '4x5', '11': '1x1', '54': '5x4', '169': '16x9' };
describe('Directory website reel formats', () => {
  it('reports each visible website reel in its stored format', async () => {
    const headers = { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '', 'Content-Type': 'application/json' };
    const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/directory_faceted_search`, { method: 'POST', headers, body: JSON.stringify({ page_size: 240 }) });
    expect(response.ok).toBe(true);
    const result = await response.json();
    const source = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/site_reels?select=id,format&published=eq.true`, { headers });
    expect(source.ok).toBe(true);
    const rows: { id: string; format: string }[] = await source.json();
    const pairs = rows
      .map((row) => ({ row, reel: result.reels.find((r: { id: string; kind: string }) => r.id === row.id && r.kind === 'site') }))
      .filter((p) => p.reel && EXPECTED[p.row.format]);
    expect(pairs.length).toBeGreaterThan(0);
    for (const { row, reel } of pairs) expect(reel.formats).toEqual([EXPECTED[row.format]]);
  });
});
