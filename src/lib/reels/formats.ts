// Export file names end in _<width>x<height>.mp4|gif; this maps those pixel sizes to the reel's size names.
const RATIOS: [string, number][] = [["9:16", 9 / 16], ["4:5", 4 / 5], ["1:1", 1], ["5:4", 5 / 4], ["16:9", 16 / 9]];

export function ratioOf(width: number, height: number): string | null {
  if (!(width > 0) || !(height > 0)) return null;
  const r = width / height;
  return RATIOS.find(([, v]) => Math.abs(r - v) < 0.01)?.[0] ?? null;
}

export function ratioOfFile(name: string): string | null {
  const m = /_(\d+)x(\d+)\.(mp4|gif)$/i.exec(name);
  return m ? ratioOf(Number(m[1]), Number(m[2])) : null;
}

/** Sizes present in a set of export files, in the standard order. */
export function exportedFormats(names: string[]): string[] {
  const found = new Set(names.map(ratioOfFile).filter((x): x is string => !!x));
  return RATIOS.map(([k]) => k).filter((k) => found.has(k));
}
