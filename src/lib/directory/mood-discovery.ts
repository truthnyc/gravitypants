import type { TagKind } from "./tag-kinds";

type CatalogMood = { name: string; family: string; kind: TagKind };

/** Only recognised mood tags become discovery cues; occasions and unknown tags never do. */
export function moodDiscovery(tags: string[], catalog: CatalogMood[], aliases: Record<string, string> = {}, preferred?: string) {
  const names = [...new Set(tags.map((tag) => {
    const name = tag.trim().toLowerCase();
    return aliases[name] ?? name;
  }))];
  const moods = names.flatMap((name) => {
    const row = catalog.find((m) => m.name === name && m.kind === "mood");
    return row ? [row] : [];
  });
  const picked = preferred?.toLowerCase();
  const cues = [...moods.filter((m) => m.name === picked), ...moods.filter((m) => m.name !== picked)].slice(0, 2);
  return { cues, families: [...new Set(cues.map((m) => m.family))] };
}
