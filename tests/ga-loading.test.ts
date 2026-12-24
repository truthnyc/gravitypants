import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/site/ga.functions", () => ({ getMeasurementId: async () => "G-TEST01" }));

type Added = { src?: string; id?: string };

function page(search: string) {
  const added: Added[] = [];
  const win = Object.assign(new EventTarget(), { location: { search, origin: "https://gravitypants.com" } });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", { createElement: () => ({}), head: { appendChild: (s: Added) => added.push(s) } });
  return { added, win };
}

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

describe("Google Analytics loading", () => {
  it("waits for the visitor's first interaction, keeping the page view queued", async () => {
    const { added, win } = page("");
    const { trackGaPage } = await import("@/lib/site/ga");
    await trackGaPage("gravitypants.com", "/");
    expect(added).toHaveLength(0);
    expect((win as unknown as { dataLayer: unknown[] }).dataLayer.length).toBeGreaterThan(0);
    win.dispatchEvent(new Event("scroll"));
    win.dispatchEvent(new Event("pointerdown"));
    expect(added).toHaveLength(1);
    expect(added[0]?.src).toBe("https://www.googletagmanager.com/gtag/js?id=G-TEST01");
  });

  it("loads at once for a visit that arrives with campaign details in the address", async () => {
    const { added } = page("?utm_source=newsletter");
    const { trackGaPage } = await import("@/lib/site/ga");
    await trackGaPage("gravitypants.com", "/");
    expect(added).toHaveLength(1);
  });
});
