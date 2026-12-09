import { describe, expect, it } from "vitest";
import { headerReelsSearch } from "@/lib/reels/header-search";

describe("header reel search", () => {
  it("passes the typed reel name to the library and opens All reels", () => {
    const search = headerReelsSearch("/app/reels", { tab: "exports" }, "20 Years of Excellence");
    expect(search.q).toBe("20 Years of Excellence");
    expect(search.tab).toBe("all");
  });
  it("preserves current library filters and clears the query when emptied", () => {
    const search = headerReelsSearch("/app/reels", { q: "old", format: "4:5", collection: "collection-a", sort: "edited", source: "staff" }, "");
    expect(search.q).toBe("");
    expect(search.format).toBe("4:5");
    expect(search.collection).toBe("collection-a");
    expect(search.sort).toBe("edited");
    expect(search.source).toBe("staff");
  });
  it("does not import unrelated filters when submitted from another page", () => {
    const search = headerReelsSearch("/app/results", { tab: "meta", source: "other", sort: "unrelated" }, "Marsèll");
    expect(search.q).toBe("Marsèll");
    expect(search.tab).toBe("all");
    expect(search.source).toBe("");
    expect(search.sort).toBe("newest");
  });
});