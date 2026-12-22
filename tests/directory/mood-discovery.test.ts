import { describe, expect, it } from "vitest";
import { moodDiscovery } from "@/lib/directory/mood-discovery";
const catalog = [
  { name: "calm", family: "Calm", kind: "mood" as const },
  { name: "cozy", family: "Warm", kind: "mood" as const },
  { name: "warm", family: "Warm", kind: "mood" as const },
  { name: "winter", family: "Season", kind: "season" as const },
];
describe("reel mood discovery", () => {
  it("shows at most two real mood cues without changing stored tags", () => {
    const tags = ["calm", "cozy", "warm", "winter"];
    expect(moodDiscovery(tags, catalog).cues.map((m) => m.name)).toEqual(["calm", "cozy"]);
    expect(tags).toHaveLength(4);
  });
  it("prioritises the selected mood when the reel carries it", () => {
    expect(moodDiscovery(["calm", "cozy", "warm"], catalog, {}, "warm").cues.map((m) => m.name)).toEqual(["warm", "calm"]);
  });
  it("does not invent cues from occasions, unknown names or empty tags", () => {
    expect(moodDiscovery(["winter", "unknown"], catalog).cues).toEqual([]);
    expect(moodDiscovery([], catalog).families).toEqual([]);
  });
  it("resolves aliases and offers each family only once", () => {
    const result = moodDiscovery(["cosy", "cozy", "warm"], catalog, { cosy: "cozy" });
    expect(result.cues.map((m) => m.name)).toEqual(["cozy", "warm"]);
    expect(result.families).toEqual(["Warm"]);
  });
});
