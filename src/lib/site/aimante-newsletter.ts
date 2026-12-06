import { z } from "zod";

export const AIMANTE_NEWSLETTER_STORAGE_KEY = "aimante-newsletter";
export const AIMANTE_NEWSLETTER_SETTINGS_KEY = "aimante_newsletter_popup";
export const AIMANTE_NEWSLETTER_DELAY_MS = 10_000;

const reelKind = z.enum(["directory", "site"]);
const copy = (max: number) => z.string().trim().max(max);

const aimanteNewsletterShape = z.object({
  enabled: z.boolean(),
  eyebrow: copy(40),
  line1: copy(60).min(1),
  line2: copy(60),
  description: copy(300),
  buttonLabel: copy(60).min(1),
  note: copy(120),
  successTitle: copy(60).min(1),
  successDescription: copy(240),
  reelId: z.string().uuid().nullable(),
  reelKind: reelKind.nullable(),
});

export const aimanteNewsletterSchema = aimanteNewsletterShape.superRefine((value, ctx) => {
  if ((value.reelId === null) !== (value.reelKind === null)) {
    ctx.addIssue({
      code: "custom",
      message: "Choose both the reel and its kind, or use the automatic reel.",
    });
  }
});

export type AimanteNewsletterContent = z.infer<typeof aimanteNewsletterSchema>;
export type AimanteReelKind = z.infer<typeof reelKind>;

export const DEFAULT_AIMANTE_NEWSLETTER: AimanteNewsletterContent = {
  // The separate Campaign Monitor audience must be configured before this goes live.
  enabled: false,
  eyebrow: "The Aimanté letter",
  line1: "New brands,",
  line2: "by mood.",
  description:
    "A short note every other week: brands we've just found, the reels worth watching, and the moods they belong to.",
  buttonLabel: "Send me new brands",
  note: "Free. Unsubscribe anytime.",
  successTitle: "You're in.",
  successDescription: "Check your inbox to confirm. Your first letter arrives with the next issue.",
  reelId: null,
  reelKind: null,
};

/** Saved settings are merged over known defaults; malformed fields never reach the public popup. */
export function mergeAimanteNewsletter(value: unknown): AimanteNewsletterContent {
  const parsed = aimanteNewsletterShape.partial().safeParse(value ?? {});
  if (!parsed.success) return DEFAULT_AIMANTE_NEWSLETTER;
  const merged: AimanteNewsletterContent = { ...DEFAULT_AIMANTE_NEWSLETTER };
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value !== undefined) (merged as unknown as Record<string, unknown>)[key] = value;
  }
  return merged;
}

/** Account, authentication and application journeys never get a marketing interruption. */
export function aimanteNewsletterPathAllowed(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/join" || path === "/aimante/join") return false;
  if (["/signin", "/signup", "/sign-in", "/sign-up", "/reset"].includes(path)) return false;
  return !/^\/(app|admin)(\/|$)/.test(path);
}

export function shouldShowAimanteNewsletter(input: {
  now: number;
  eligibleAt: number;
  wanted: boolean;
  blocked: boolean;
  seen: boolean;
}): boolean {
  return input.wanted && !input.blocked && !input.seen && input.now >= input.eligibleAt;
}

type ReelChoice = { id: string; kind: AimanteReelKind };

/** Automatic means the first current carousel reel; an override may come from the public reel library. */
export function selectAimanteNewsletterReel<T extends ReelChoice>(
  featured: T[],
  library: T[],
  selected: { reelId: string | null; reelKind: AimanteReelKind | null },
): T | null {
  if (selected.reelId && selected.reelKind) {
    const picked =
      library.find((reel) => reel.id === selected.reelId && reel.kind === selected.reelKind) ??
      featured.find((reel) => reel.id === selected.reelId && reel.kind === selected.reelKind);
    if (picked) return picked;
  }
  return featured[0] ?? null;
}

export function aimanteReelAspect(format: string | undefined): string {
  switch (format) {
    case "16x9":
      return "16 / 9";
    case "5x4":
      return "5 / 4";
    case "4x5":
      return "4 / 5";
    case "1x1":
      return "1 / 1";
    default:
      return "9 / 16";
  }
}
