import { describe, expect, it } from "vitest";
import { META_FIELDS, dateInZone, endOfDayInZone, budgetProblem, resolveBudget, toMinorUnits, fromMinorUnits } from "../src/lib/meta/publish";
import { buildTree } from "../src/lib/meta/reporting";

// A fake Graph API that, like Meta, rejects fields a level doesn't have.
function fakeMeta() {
  const store: Record<string, Record<string, any>> = {
    c1: { id: "c1", level: "campaign", name: "Reel campaign", status: "PAUSED", effective_status: "PAUSED", daily_budget: "500" },
    s1: { id: "s1", level: "adset", name: "Reel ad set", status: "PAUSED", effective_status: "PAUSED", campaign_id: "c1", end_time: "2026-12-31T23:59:00+0000" },
  };
  const allowed: Record<string, string[]> = { campaign: META_FIELDS.campaign.split(","), adset: META_FIELDS.adset.split(",") };
  return {
    get(id: string, fields: string) {
      const o = store[id]!;
      for (const f of fields.split(",")) if (!allowed[o["level"]]!.includes(f)) throw new Error(`(#100) Tried accessing nonexisting field (${f})`);
      return Object.fromEntries(fields.split(",").map((f) => [f, o[f]]));
    },
    post(id: string, body: Record<string, string>) {
      const o = store[id]!;
      for (const f of Object.keys(body)) if (!allowed[o["level"]]!.includes(f)) throw new Error(`(#100) nonexisting field (${f})`);
      Object.assign(o, body);
    },
  };
}

describe("Meta budget and end date", () => {
  it("never asks a campaign for end_time", () => {
    expect(META_FIELDS.campaign.split(",")).not.toContain("end_time");
    expect(META_FIELDS.campaign.split(",")).toContain("stop_time");
    expect(META_FIELDS.adset.split(",")).toContain("end_time");
  });

  it("changes a paused Publish to Meta campaign's daily budget from 5 to 6 and reads 6 back", () => {
    const meta = fakeMeta();
    const ids = { campaignId: "c1", adsetId: "s1" };
    const open = resolveBudget(meta.get("c1", META_FIELDS.campaign), meta.get("s1", META_FIELDS.adset), ids);
    expect(open.level).toBe("campaign");
    expect(open.kind).toBe("daily");
    expect(fromMinorUnits(open.minor, "USD")).toBe(5);
    expect(open.endTime).toBe("2026-12-31T23:59:00+0000");
    meta.post(open.id, { daily_budget: String(toMinorUnits(6, "USD")) });
    const after = resolveBudget(meta.get("c1", META_FIELDS.campaign), meta.get("s1", META_FIELDS.adset), ids);
    expect(fromMinorUnits(after.minor, "USD")).toBe(6);
  });

  it("uses the ad set budget when the campaign has none", () => {
    const b = resolveBudget({ status: "PAUSED" }, { daily_budget: "700" }, { campaignId: "c", adsetId: "s" });
    expect(b).toMatchObject({ level: "adset", id: "s", minor: 700 });
  });

  it("shows Budget and end date on the level holding the budget", () => {
    const objs = [
      { level: "campaign", meta_id: "c1", parent_meta_id: null, name: "A", effective_status: "PAUSED", daily_budget_cents: 500 },
      { level: "adset", meta_id: "s1", parent_meta_id: "c1", name: "A1", effective_status: "PAUSED", daily_budget_cents: null },
      { level: "campaign", meta_id: "c2", parent_meta_id: null, name: "B", effective_status: "PAUSED", daily_budget_cents: null },
      { level: "adset", meta_id: "s2", parent_meta_id: "c2", name: "B1", effective_status: "PAUSED", daily_budget_cents: 900 },
    ];
    const tree = buildTree([], objs);
    const a = tree.find((n) => n.id === "c1")!; const b = tree.find((n) => n.id === "c2")!;
    expect([a.budgetHere, a.children[0]!.budgetHere]).toEqual([true, false]);
    expect([b.budgetHere, b.children[0]!.budgetHere]).toEqual([false, true]);
  });

  it("moves the ad set end date by one day in the ad account time zone and back", () => {
    const meta = fakeMeta();
    const tz = "America/Los_Angeles";
    meta.post("s1", { end_time: endOfDayInZone("2026-12-16", tz) });
    expect(endOfDayInZone("2026-12-16", tz)).toBe("2026-12-16T23:59:00-08:00");
    expect(dateInZone(meta.get("s1", META_FIELDS.adset)["end_time"], tz)).toBe("2026-12-16");
    meta.post("s1", { end_time: endOfDayInZone("2026-12-15", tz) });
    expect(dateInZone(meta.get("s1", META_FIELDS.adset)["end_time"], tz)).toBe("2026-12-15");
    expect(endOfDayInZone("2026-07-01", "Australia/Sydney")).toBe("2026-07-01T23:59:00+10:00");
    expect(() => meta.post("c1", { end_time: "x" })).toThrow();
  });

  it("blocks a daily budget above the workspace maximum and sends cents", () => {
    expect(budgetProblem(6, 5)).toContain("maximum");
    expect(budgetProblem(5, 5)).toBeNull();
    expect(toMinorUnits(6, "USD")).toBe(600);
  });
});
