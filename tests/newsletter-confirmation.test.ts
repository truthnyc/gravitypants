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
    const token = url.searchParams.get("token");
    expect(token).toBeTruthy();
    if (!token) throw new Error("Missing confirmation token");
    await expect(verifyNewsletterConfirmation(token)).resolves.toMatchObject({
      email: "person@example.com",
      source: "aimante_popup",
    });
  });

  it.each(["popup", "footer"] as const)("requires confirmation for Gravity Pants %s signups before adding them to the audience", async (source) => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    const { token, confirmationUrl } = await createNewsletterConfirmation(
      "person@example.com",
      source,
      "https://gravitypants.com",
    );
    expect(new URL(confirmationUrl).origin).toBe("https://gravitypants.com");
    expect(fetchMock).not.toHaveBeenCalled();
    const confirmed = await verifyNewsletterConfirmation(token);
    expect(confirmed).toMatchObject({ email: "person@example.com", source });
    if (!confirmed) throw new Error("Gravity Pants confirmation failed");
    await addConfirmedNewsletterSubscriber(confirmed.email, confirmed.source);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    if (!call) throw new Error("Missing subscriber request");
    expect(call[0]).toBe("https://api.createsend.com/api/v3.3/subscribers/gravity-list.json");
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
