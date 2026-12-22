import { describe, expect, it } from "vitest";
import { stockLabel } from "@/lib/directory/products";

describe("sold-out products on reels", () => {
  it("labels an out-of-stock product Sold out", () => {
    expect(stockLabel({ availability: "out_of_stock" })).toBe("Sold out");
  });
  it("adds no label when a product is in stock or its stock is unknown", () => {
    expect(stockLabel({ availability: "in_stock" })).toBeNull();
    expect(stockLabel({ availability: "unknown" })).toBeNull();
    expect(stockLabel({})).toBeNull();
  });
});
