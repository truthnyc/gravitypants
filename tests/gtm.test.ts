import { describe, expect, it } from "vitest";
import { gtmLoadsAtOnce, gtmScriptUrl, onFirstInteraction } from "@/lib/site/gtm";

// Placement checks pass an explicit ID; the last check pins the real container.
const ID = "GTM-TEST01";

describe("Tag Manager container placement", () => {
  it("loads on public marketing pages", () => {
    expect(gtmScriptUrl("gravitypants.com", "/", ID)).toBe("https://www.googletagmanager.com/gtm.js?id=GTM-TEST01");
    expect(gtmScriptUrl("www.gravitypants.com", "/how-it-works", ID)).toContain("gtm.js?id=GTM-TEST01");
  });

  it("stays off the app, staff tools, embedded players and the API", () => {
    for (const path of ["/app/ads", "/admin", "/shopify/welcome", "/embed/reel/abc", "/api/public/weekly-report"]) {
      expect(gtmScriptUrl("gravitypants.com", path, ID)).toBeNull();
    }
  });

  it("loads on public Aimanté pages through the shared measurement scope", () => {
    expect(gtmScriptUrl("aimante.co", "/", ID)).toBe("https://www.googletagmanager.com/gtm.js?id=GTM-TEST01");
    expect(gtmScriptUrl("www.aimante.co", "/b/sail-racing", ID)).toBe("https://www.googletagmanager.com/gtm.js?id=GTM-TEST01");
    expect(gtmScriptUrl("aimante.co", "/embed/reel/abc", ID)).toBeNull();
    expect(gtmScriptUrl("aimante.co", "/app/reels", ID)).toBeNull();
  });

  it("stays off sign-in pages, legacy Directory paths and other hosts", () => {
    expect(gtmScriptUrl("gravitypants.com", "/directory/ippawards", ID)).toBeNull();
    expect(gtmScriptUrl("gravitypants.com", "/signin", ID)).toBeNull();
    expect(gtmScriptUrl("id-preview--abc.lovable.app", "/", ID)).toBeNull();
  });

  it("uses the real container on the public homepage by default", () => {
    expect(gtmScriptUrl("gravitypants.com", "/")).toBe("https://www.googletagmanager.com/gtm.js?id=GTM-P66HK9ZR");
  });

  it("waits for the visitor unless the landing address carries campaign or click details", () => {
    expect(gtmLoadsAtOnce("")).toBe(false);
    expect(gtmLoadsAtOnce("?")).toBe(false);
    expect(gtmLoadsAtOnce("?gclid=abc")).toBe(true);
    expect(gtmLoadsAtOnce("?utm_source=newsletter")).toBe(true);
  });

  it("starts on the visitor's first interaction, and only once", () => {
    const page = new EventTarget();
    let runs = 0;
    onFirstInteraction(page, () => { runs += 1; });
    expect(runs).toBe(0);
    page.dispatchEvent(new Event("load"));
    expect(runs).toBe(0);
    page.dispatchEvent(new Event("scroll"));
    page.dispatchEvent(new Event("pointerdown"));
    page.dispatchEvent(new Event("keydown"));
    expect(runs).toBe(1);
  });
});
