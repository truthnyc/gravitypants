// Spots starter text left in a reel (template placeholders such as "Your headline"), client-safe.
const STARTER = [/^your headline$/i, /^a short line$/i, /lorem ipsum/i, /^headline( here)?$/i, /^your (text|brand|tagline)( here)?$/i, /\[[^\]]+\]/, /^type (something|here)/i];

export const isPlaceholderText = (t: string | null | undefined) => !!t && STARTER.some((r) => r.test(t.trim()));

type T = { text?: string | null } | null | undefined;
type PF = { headline?: T; subline?: T; format_overrides?: Record<string, { headline?: T; subline?: T } | undefined> | null };
export type PlaceholderIssue = { photo: number; panel: "headline" | "subline"; format?: string };

export function placeholderIssues(frames: PF[], formats?: readonly string[]): PlaceholderIssue[] {
  return frames.flatMap((frame, i) => {
    const own = frame.format_overrides ?? {};
    const sizes: (string | undefined)[] = formats?.length ? [...formats] : Object.keys(own).length ? Object.keys(own) : [undefined];
    return sizes.flatMap((format) => (["headline", "subline"] as const).flatMap((panel) => {
      const override = format ? own[format]?.[panel] : undefined;
      // Null removes the element; an empty string replaces the base text too.
      const text = override === null ? null : override?.text !== undefined ? override.text : frame[panel]?.text;
      return isPlaceholderText(text) ? [{ photo: i + 1, panel, ...(format ? { format } : {}) }] : [];
    }));
  });
}

export function placeholderBlock(frames: PF[], action: "export" | "meta" | "template", formats?: readonly string[]) {
  const issues = placeholderIssues(frames, formats);
  return { issues, blocked: action !== "template" && issues.length > 0 };
}

export const placeholderBlockMessage = (photos: number[]) =>
  `${placeholderWarning(photos)} Replace or remove it before you export.`;

export function assertNoPlaceholderText(frames: PF[], formats?: readonly string[]) {
  const result = placeholderBlock(frames, "export", formats);
  if (result.blocked) throw new Error(placeholderBlockMessage([...new Set(result.issues.map((issue) => issue.photo))]));
}

/**
 * Photo numbers (1-based) whose headline or subline still holds starter text in a size being shown.
 * Size-specific text overrides the base text; without `formats`, the sizes that have their own settings are checked.
 */
export function placeholderPhotos(frames: PF[], formats?: readonly string[]): number[] {
  return [...new Set(placeholderIssues(frames, formats).map((issue) => issue.photo))];
}

export const placeholderWarning = (photos: number[]) =>
  `Photo${photos.length === 1 ? "" : "s"} ${photos.join(", ")} still ${photos.length === 1 ? "has" : "have"} placeholder text.`;
