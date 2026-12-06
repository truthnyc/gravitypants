import { describe, expect, it } from "vitest";
import {
  AIMANTE_NEWSLETTER_DELAY_MS,
  AIMANTE_NEWSLETTER_SETTINGS_KEY,
  AIMANTE_NEWSLETTER_STORAGE_KEY,
  DEFAULT_AIMANTE_NEWSLETTER,
  aimanteNewsletterPathAllowed,
  aimanteNewsletterSchema,
  aimanteReelAspect,
  mergeAimanteNewsletter,
  selectAimanteNewsletterReel,
  shouldShowAimanteNewsletter,
} from "@/lib/site/aimante-newsletter";
import { newsletterListEnvironmentKey } from "@/lib/site/newsletter";

describe("Aimanté newsletter settings", () => {
  it("uses the requested storage and settings keys", () => {
    expect(AIMANTE_NEWSLETTER_STORAGE_KEY).toBe("aimante-newsletter");
    expect(AIMANTE_NEWSLETTER_SETTINGS_KEY).toBe("aimante_newsletter_popup");
  });

  it("starts disabled until the separate audience is configured", () => {
    expect(DEFAULT_AIMANTE_NEWSLETTER.enabled).toBe(false);
    expect(DEFAULT_AIMANTE_NEWSLETTER.buttonLabel).toBe("Send me new brands");
    expect(DEFAULT_AIMANTE_NEWSLETTER.note).toBe("Free. Unsubscribe anytime.");
  });

  it("merges valid saved copy over the supplied defaults", () => {
    const merged = mergeAimanteNewsletter({ enabled: true, line2: "by feeling." });
    expect(merged.enabled).toBe(true);
    expect(merged.line1).toBe("New brands,");
    expect(merged.line2).toBe("by feeling.");
  });

  it("requires a reel id and kind together", () => {
    expect(
      aimanteNewsletterSchema.safeParse({
        ...DEFAULT_AIMANTE_NEWSLETTER,
        reelId: crypto.randomUUID(),
      }).success,
    ).toBe(false);
  });
});

describe("popup eligibility", () => {
  it.each([
    "/join",
    "/join/",
    "/aimante/join",
    "/signin",
    "/sign-in",
    "/signup",
    "/reset",
    "/app/account",
    "/admin/newsletter",
  ])("never interrupts %s", (path) => expect(aimanteNewsletterPathAllowed(path)).toBe(false));

  it.each(["/", "/directory", "/c/food-drink", "/b/convive", "/aimante/about"])(
    "allows public browsing at %s",
    (path) => expect(aimanteNewsletterPathAllowed(path)).toBe(true),
  );

  it("never shows during the first ten seconds", () => {
    expect(
      shouldShowAimanteNewsletter({
        now: 9_999,
        eligibleAt: AIMANTE_NEWSLETTER_DELAY_MS,
        wanted: true,
        blocked: false,
        seen: false,
      }),
    ).toBe(false);
    expect(
      shouldShowAimanteNewsletter({
        now: 10_000,
        eligibleAt: AIMANTE_NEWSLETTER_DELAY_MS,
        wanted: true,
        blocked: false,
        seen: false,
      }),
    ).toBe(true);
  });

  it("waits for a trigger, an unobstructed visitor and an unused storage key", () => {
    const base = { now: 20_000, eligibleAt: 10_000, wanted: true, blocked: false, seen: false };
    expect(shouldShowAimanteNewsletter({ ...base, wanted: false })).toBe(false);
    expect(shouldShowAimanteNewsletter({ ...base, blocked: true })).toBe(false);
    expect(shouldShowAimanteNewsletter({ ...base, seen: true })).toBe(false);
  });
});

describe("featured reel selection", () => {
  const first = { id: crypto.randomUUID(), kind: "site" as const, name: "First" };
  const second = { id: crypto.randomUUID(), kind: "directory" as const, name: "Second" };

  it("uses the first Featured this week reel by default", () => {
    expect(
      selectAimanteNewsletterReel([first], [first, second], { reelId: null, reelKind: null }),
    ).toBe(first);
  });

  it("uses an admin override from the public library", () => {
    expect(
      selectAimanteNewsletterReel([first], [first, second], {
        reelId: second.id,
        reelKind: second.kind,
      }),
    ).toBe(second);
  });

  it("falls back to the carousel if an override is no longer public", () => {
    expect(
      selectAimanteNewsletterReel([first], [first], { reelId: second.id, reelKind: second.kind }),
    ).toBe(first);
  });

  it("keeps every reel's own aspect ratio", () => {
    expect(aimanteReelAspect("9x16")).toBe("9 / 16");
    expect(aimanteReelAspect("4x5")).toBe("4 / 5");
    expect(aimanteReelAspect("1x1")).toBe("1 / 1");
    expect(aimanteReelAspect("5x4")).toBe("5 / 4");
    expect(aimanteReelAspect("16x9")).toBe("16 / 9");
  });
});

describe("subscriber audiences", () => {
  it("routes both Aimanté sources only to the separate Aimanté list", () => {
    expect(newsletterListEnvironmentKey("aimante_popup")).toBe("CAMPAIGN_MONITOR_AIMANTE_LIST_ID");
    expect(newsletterListEnvironmentKey("aimante_footer")).toBe("CAMPAIGN_MONITOR_AIMANTE_LIST_ID");
  });

  it("keeps Gravity Pants sources on the original list", () => {
    expect(newsletterListEnvironmentKey("popup")).toBe("CAMPAIGN_MONITOR_LIST_ID");
    expect(newsletterListEnvironmentKey("footer")).toBe("CAMPAIGN_MONITOR_LIST_ID");
  });
});
