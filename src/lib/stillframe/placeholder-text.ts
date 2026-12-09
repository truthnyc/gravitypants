// Spots starter text left in a reel (template placeholders such as "Your headline"), client-safe.
const STARTER = [/^your headline$/i, /^a short line$/i, /lorem ipsum/i, /^headline( here)?$/i, /^your (text|brand|tagline)( here)?$/i, /\[[^\]]+\]/, /^type (something|here)/i];

export const isPlaceholderText = (t: string | null | undefined) => !!t && STARTER.some((r) => r.test(t.trim()));

type T = { text?: string | null } | null | undefined;
type PF = { headline?: T; subline?: T; format_overrides?: Record<string, { headline?: T; subline?: T } | undefined> | null };

/**
 * Photo numbers (1-based) whose headline or subline still holds starter text in a size being shown.
 * Size-specific text overrides the base text; without `formats`, the sizes that have their own settings are checked.
 */
export function placeholderPhotos(frames: PF[], formats?: readonly string[]): number[] {
  return frames.flatMap((f, i) => {
    const fo = f.format_overrides ?? {};
    const sizes = formats?.length ? formats : Object.keys(fo);
    const bad = (o?: { headline?: T; subline?: T }) =>
      isPlaceholderText(o?.headline?.text ?? f.headline?.text) || isPlaceholderText(o?.subline?.text ?? f.subline?.text);
    const hit = sizes.length ? sizes.some((k) => bad(fo[k])) : bad(undefined);
    return hit ? [i + 1] : [];
  });
}

export const placeholderWarning = (photos: number[]) =>
  `Photo${photos.length === 1 ? "" : "s"} ${photos.join(", ")} still ${photos.length === 1 ? "has" : "have"} placeholder text.`;
