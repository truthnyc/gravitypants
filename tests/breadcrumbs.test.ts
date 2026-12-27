import { describe, expect, it } from "vitest";
import { breadcrumbTrail } from "@/lib/site/breadcrumbs";

describe("breadcrumb navigation scope", () => {
  it("omits both home pages and the Aimanté home", () => {
    expect(breadcrumbTrail("/", "public")).toEqual([]);
    expect(breadcrumbTrail("/admin/", "admin")).toEqual([]);
    expect(breadcrumbTrail("/directory", "public", undefined, true)).toEqual([]);
  });
  it("links article parents and uses the loaded title", () => {
    expect(breadcrumbTrail("/blog/product-link", "public", "Three reel ideas")).toEqual([
      { label: "Home", to: "/" }, { label: "Blog", to: "/blog" }, { label: "Three reel ideas", to: "/blog/product-link" },
    ]);
  });
  it("keeps staff trails inside admin and hides raw IDs", () => {
    expect(breadcrumbTrail("/admin/blog/ad95507e-c98e-46f7-b362-c3b3c4d0ec16", "admin")).toEqual([
      { label: "Admin", to: "/admin" }, { label: "Blog drafts", to: "/admin/blog" }, { label: "Review article", to: "/admin/blog/ad95507e-c98e-46f7-b362-c3b3c4d0ec16" },
    ]);
  });
  it("never invents an industry parent page", () => {
    expect(breadcrumbTrail("/for/jewelry", "public", "Jewelry video ads").map((c) => c.to)).toEqual(["/", "/for/jewelry"]);
  });
  it("uses Aimanté's actual guide and home destinations", () => {
    expect(breadcrumbTrail("/aimante/guides/autumn", "public", "Autumn finds", true).map((c) => c.to)).toEqual(["/directory", "/aimante/guides", "/aimante/guides/autumn"]);
    expect(breadcrumbTrail("/directory/purl-soho", "public", "Purl Soho", true).map((c) => c.to)).toEqual(["/directory", "/directory/purl-soho"]);
  });
  it("keeps application, authentication and embedded screens unchanged", () => {
    for (const path of ["/app/reels", "/shopify", "/embed/reel/example", "/signin", "/signup"]) expect(breadcrumbTrail(path, "public")).toEqual([]);
  });
});