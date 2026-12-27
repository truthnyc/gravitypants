import { describe, expect, it, vi } from "vitest";
import { templateForShop, templateThumbnailPath } from "@/lib/shopify/template-access";
import { listTemplates } from "@/lib/shopify/session.server";
import { templateCards } from "@/lib/shopify/template-cards.server";

const shop = "client-a.myshopify.com";
const template = { id: "one", name: "Private look", source: "system", status: "published", format: "9:16", settings: { primary_format: "9:16", frames: [{}] }, shopify_stores: [] as string[], thumbnail_url: "system/templates/one/preview.jpg" };

describe("Shopify shared and store-private templates", () => {
  it("keeps shared templates available to every store", () => {
    expect(templateForShop(template, shop)).toBe(true);
    expect(templateForShop(template, "client-b.myshopify.com")).toBe(true);
  });
  it("shows an assigned template only to the selected stores", () => {
    const privateTemplate = { ...template, shopify_stores: [shop] };
    expect(templateForShop(privateTemplate, shop)).toBe(true);
    expect(templateForShop(privateTemplate, "client-b.myshopify.com")).toBe(false);
  });
  it.each(["draft", "archived"])("never exposes %s templates", (status) => {
    expect(templateForShop({ ...template, status }, shop)).toBe(false);
  });
  it("retains portrait and nonempty-slide requirements", () => {
    expect(templateForShop({ ...template, settings: { primary_format: "1:1", frames: [{}] } }, shop)).toBe(false);
    expect(templateForShop({ ...template, settings: { frames: [] } }, shop)).toBe(false);
    expect(templateForShop({ ...template, source: "user" }, shop)).toBe(false);
  });
  it("filters before any shop selector or mutation can access a template", async () => {
    const rows = [template, { ...template, id: "assigned", shopify_stores: [shop] }, { ...template, id: "other", shopify_stores: ["client-b.myshopify.com"] }];
    const chain = { select: vi.fn(), eq: vi.fn(), or: vi.fn(), order: vi.fn() };
    for (const fn of [chain.select, chain.eq, chain.or]) fn.mockReturnValue(chain);
    chain.order.mockReturnValueOnce(chain).mockResolvedValueOnce({ data: rows, error: null });
    const admin = { from: vi.fn(() => chain) } as unknown as Parameters<typeof listTemplates>[0];
    expect((await listTemplates(admin, shop)).map((t) => t.id)).toEqual(["one", "assigned"]);
    expect(chain.or).toHaveBeenCalledWith(`shopify_stores.eq.{},shopify_stores.cs.{${shop}}`);
  });
  it("does not disguise database failures as an empty template catalog", async () => {
    const chain = { select: vi.fn(), eq: vi.fn(), or: vi.fn(), order: vi.fn() };
    for (const fn of [chain.select, chain.eq, chain.or]) fn.mockReturnValue(chain);
    chain.order.mockReturnValueOnce(chain).mockResolvedValueOnce({ error: { message: "failure" } });
    await expect(listTemplates({ from: () => chain } as unknown as Parameters<typeof listTemplates>[0], shop)).rejects.toThrow("Templates couldn't be loaded");
  });
});

describe("Shopify template thumbnails", () => {
  it("accepts only the template's own art, not another template or customer file", () => {
    expect(templateThumbnailPath("one", template.thumbnail_url)).toBe(template.thumbnail_url);
    expect(templateThumbnailPath("two", template.thumbnail_url)).toBeNull();
    expect(templateThumbnailPath("one", "client/private-photo.jpg")).toBeNull();
    expect(templateThumbnailPath("one", "system/templates/one/../two/preview.jpg")).toBeNull();
  });
  it("returns temporary preview links instead of raw storage paths", async () => {
    const sign = vi.fn().mockResolvedValue({ data: [{ path: template.thumbnail_url, signedUrl: "https://example.com/signed-preview" }] });
    const admin = { storage: { from: vi.fn(() => ({ createSignedUrls: sign })) } } as unknown as Parameters<typeof templateCards>[0];
    expect(await templateCards(admin, [template])).toEqual([{ id: "one", name: "Private look", thumbnail_url: "https://example.com/signed-preview" }]);
    expect(sign).toHaveBeenCalledExactlyOnceWith([template.thumbnail_url], 3600);
  });
  it("keeps missing images selectable without signing unrelated media", async () => {
    const sign = vi.fn();
    const admin = { storage: { from: () => ({ createSignedUrls: sign }) } } as unknown as Parameters<typeof templateCards>[0];
    const cards = await templateCards(admin, [{ ...template, thumbnail_url: null }, { ...template, id: "two", thumbnail_url: "client/private.jpg" }]);
    expect(cards.map((c) => c.thumbnail_url)).toEqual([null, null]);
    expect(sign).not.toHaveBeenCalled();
  });
});