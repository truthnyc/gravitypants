// Spots starter text left in a reel (template placeholders such as "Your headline"), client-safe.
const STARTER = [/^your headline$/i, /^a short line$/i, /lorem ipsum/i, /^headline( here)?$/i, /^your (text|brand|tagline)( here)?$/i, /\[[^\]]+\]/, /^type (something|here)/i];

export const isPlaceholderText = (t: string | null | undefined) => !!t && STARTER.some((r) => r.test(t.trim()));

/** Photo numbers (1-based) whose headline or subline still holds starter text. */
export function placeholderPhotos(frames: Array<{ headline?: { text?: string | null } | null; subline?: { text?: string | null } | null }>): number[] {
  return frames.flatMap((f, i) => (isPlaceholderText(f.headline?.text) || isPlaceholderText(f.subline?.text) ? [i + 1] : []));
}

export const placeholderWarning = (photos: number[]) =>
  `Photo${photos.length === 1 ? "" : "s"} ${photos.join(", ")} still ${photos.length === 1 ? "has" : "have"} placeholder text.`;
