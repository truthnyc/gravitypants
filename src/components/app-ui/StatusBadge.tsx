// The one status pill used across reels, channel cards and Meta ads. Colours are fixed by meaning, never per screen.
export type StatusTone = "grey" | "amber" | "green" | "red";
const TONE: Record<StatusTone, string> = {
  grey: "bg-ap-panel text-ap-muted",
  amber: "bg-ap-amber-soft text-ap-amber",
  green: "bg-ap-soft-blue text-ap-green",
  red: "bg-destructive/10 text-destructive",
};
const BY_LABEL: Record<string, StatusTone> = {
  draft: "grey", paused: "grey", "not connected": "grey", archived: "grey",
  "in review": "amber", processing: "amber", "needs attention": "amber", "with issues": "amber",
  active: "green", connected: "green", exported: "green", "on aimanté": "green",
  rejected: "red", error: "red",
};
export const toneFor = (label: string): StatusTone => BY_LABEL[label.toLowerCase()] ?? "grey";

export function StatusBadge({ label, tone }: { label: string; tone?: StatusTone }) {
  return <span className={`whitespace-nowrap rounded-lg px-2 py-0.5 text-[12px] font-medium ${TONE[tone ?? toneFor(label)]}`}>{label}</span>;
}
