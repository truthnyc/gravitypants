import { describe, expect, it } from "vitest";
import { afterCursor, approxTotal, decodeCursor, encodeCursor, filtersFrom, pageAfter, reelsSearchSchema } from "@/lib/reels/query";
import { toneFor } from "@/components/app-ui/StatusBadge";
import { friendlyError } from "@/lib/errors/friendly";

const base = reelsSearchSchema.parse({});

describe("reels paging", () => {
  it("40 per page, never overlapping or skipping across 1,000 reels with ties and empty values", () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ({ id: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`, roas_28d: i % 7 === 0 ? null : i % 13 }));
    const seen: string[] = [];
    let cursor = null as ReturnType<typeof decodeCursor>;
    for (;;) {
      const page = pageAfter(rows, "roas_28d", cursor);
      if (!page.length) break;
      expect(page.length).toBeLessThanOrEqual(40);
      seen.push(...page.map((r) => r.id));
      const last = page[page.length - 1]!;
      cursor = decodeCursor(encodeCursor({ v: last.roas_28d, id: last.id }));
    }
    expect(seen.length).toBe(1000);
    expect(new Set(seen).size).toBe(1000);
  });
  it("cursor filter includes empty values after numbers", () => {
    expect(afterCursor("roas_28d", { v: 3, id: "a".repeat(8) + "-0000-0000-0000-000000000000" })).toContain("roas_28d.is.null");
  });
  it("rejects tampered cursors", () => { expect(decodeCursor("not-base64!")).toBeNull(); });
});

describe("reels filters from the address", () => {
  it("keeps known statuses and formats only", () => {
    const f = filtersFrom({ ...base, status: "draft,bogus,meta", format: "4:5,3:2" });
    expect(f.status).toEqual(["draft", "meta"]);
    expect(f.format).toEqual(["4:5"]);
  });
  it("This month starts on the 1st; Last 90 days goes back 90 days", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    expect(filtersFrom({ ...base, date: "month" }, now).since).toBe("2026-12-01T00:00:00.000Z");
    expect(filtersFrom({ ...base, date: "90d" }, now).since).toBe("2026-09-09T12:00:00.000Z");
  });
  it("show archived is off by default and newest is the default sort", () => {
    const f = filtersFrom(base);
    expect(f.archived).toBe(false);
    expect(f.sort).toBe("newest");
  });
  it("approximate total", () => { expect(approxTotal(543)).toBe("About 540 reels"); });
});

describe("shared status and errors", () => {
  it("badge colours follow meaning", () => {
    expect(toneFor("Draft")).toBe("grey");
    expect(toneFor("In review")).toBe("amber");
    expect(toneFor("On Aimanté")).toBe("green");
    expect(toneFor("Rejected")).toBe("red");
  });
  it("raw provider text only goes to details", () => {
    const e = friendlyError("shopify", "HTTP 500 internal xyz");
    expect(e.message).toBe("Shopify couldn't save this change.");
    expect(e.details).toBe("HTTP 500 internal xyz");
    expect(friendlyError("meta", { code: 190 }).reconnect).toBe(true);
  });
});
