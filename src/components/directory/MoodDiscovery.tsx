import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useMoodCatalog } from "@/lib/directory/moods";
import { moodDiscovery } from "@/lib/directory/mood-discovery";
import { MOOD_FAMILY_COLORS, type MoodFamily } from "@/lib/directory/mood-admin";

const label = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/** Shared public detail cues; full tags stay in their existing section. */
export function MoodDiscovery({ tags, preferred, placement }: { tags: string[]; preferred?: string | undefined; placement: "cues" | "discovery" }) {
  const catalog = useMoodCatalog();
  const { cues, families } = moodDiscovery(tags, catalog.moods, catalog.aliases, preferred);
  if (!cues.length) return null;
  const cls = "inline-flex items-center gap-1.5 rounded-lg bg-ap-soft-blue px-3 py-1.5 text-[13px] text-ap-blue focus-visible:outline-2 focus-visible:outline-ap-blue";
  if (placement === "cues") return <div aria-label="Reel moods" className="mt-3 flex flex-wrap gap-2">
    {cues.map((mood) => <Link key={mood.name} to="/stage/$mood" params={{ mood: mood.name }} className={cls}>
      <span aria-hidden className="size-2 rounded-full" style={{ background: MOOD_FAMILY_COLORS[mood.family as MoodFamily]?.bg }} />{label(mood.name)}
    </Link>)}
  </div>;
  return <section aria-label="More with this feeling" className="mt-5">
    <h3 className="mb-2 text-[14px] font-semibold text-ap-ink">More with this feeling</h3>
    <div className="flex flex-wrap gap-2">{families.map((family) => <Link key={family} to="/stage" search={{ family: family.toLowerCase() }} className={cls}>
      Explore {family.toLowerCase()} reels <ArrowRight className="size-3.5" strokeWidth={1.7} />
    </Link>)}</div>
  </section>;
}
