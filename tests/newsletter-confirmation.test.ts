import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  NEWSLETTER_CONFIRMATION_TTL_MS,
  addConfirmedNewsletterSubscriber,
  createNewsletterConfirmation,
  verifyNewsletterConfirmation,
} from "@/lib/site/newsletter-confirmation.server";

describe("newsletter confirmation links", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-signing-secret");
    vi.stubEnv("CAMPAIGN_MONITOR_API_KEY", "test-campaign-key");
    vi.stubEnv("CAMPAIGN_MONITOR_LIST_ID", "gravity-list");
    vi.stubEnv("CAMPAIGN_MONITOR_AIMANTE_LIST_ID", "aimante-list");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("round-trips the Aimanté recipient and source in a link on the requesting site", async () => {
    const { confirmationUrl } = await createNewsletterConfirmation(
      "person@example.com",
      "aimante_popup",
      "https://aimante.co/directory?category=art",
    );
    const url = new URL(confirmationUrl);
    expect(url.origin).toBe("https://aimante.co");
    expect(url.pathname).toBe("/api/public/newsletter/confirm");
    await expect(verifyNewsletterConfirmation(url.searchParams.get("token")!)).resolves.toMatchObject({
      email: "person@example.com",
      source: "aimante_popup",
    });
  });

  it("rejects a tampered token", async () => {
    const { token } = await createNewsletterConfirmation("person@example.com", "popup", "https://gravitypants.com");
    await expect(verifyNewsletterConfirmation(`${token.slice(0, -2)}xx`)).resolves.toBeNull();
  });

  it("rejects a token signed for another environment", async () => {
    const { token } = await createNewsletterConfirmation("person@example.com", "footer", "https://gravitypants.com");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "another-secret");
    await expect(verifyNewsletterConfirmation(token)).resolves.toBeNull();
  });

  it("expires confirmation links after 24 hours", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T12:00:00Z"));
    const { token } = await createNewsletterConfirmation("person@example.com", "aimante_footer", "https://aimante.co");
    vi.setSystemTime(new Date(Date.now() + NEWSLETTER_CONFIRMATION_TTL_MS + 1));
    await expect(verifyNewsletterConfirmation(token)).resolves.toBeNull();
  });

  it("adds a confirmed Aimanté subscriber only to the Aimanté audience", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    await addConfirmedNewsletterSubscriber("person@example.com", "aimante_footer");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.createsend.com/api/v3.3/subscribers/aimante-list.json");
    expect(JSON.parse(String(init.body))).toMatchObject({
      EmailAddress: "person@example.com",
      Resubscribe: true,
      RestartSubscriptionBasedAutoresponders: true,
    });
  });
});
