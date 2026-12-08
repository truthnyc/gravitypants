import { Link } from "@tanstack/react-router";
import { Check, X } from "lucide-react";
import { useExportStatus } from "@/lib/stillframe/billing";

// Shown once after signup: presents the usage-based trial (no clock) as something the user just unlocked.
export function TrialUnlocked({ onClose }: { onClose: () => void }) {
  const { data: s } = useExportStatus();
  const total = s?.trial ? (s.limit ?? 3) : 3;
  const left = s?.trial && s.limit != null ? Math.max(0, s.limit - (s.used ?? 0)) : total;
  return (
    <section role="status" className="relative mb-5 rounded-sm bg-card px-5 py-5 shadow-card">
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-secondary-text">
        <X size={18} strokeWidth={1.7} />
      </button>
      <p className="text-[13px] font-semibold uppercase tracking-[0.06em] text-link">Free plan unlocked</p>
      <h2 className="mt-1 text-[22px] font-bold tracking-[-0.02em]">You've earned <span className="tabular-nums">{left}</span> free exports</h2>
      <ul className="mt-3 grid gap-1.5 text-[15px] text-secondary-text sm:grid-cols-3">
        <li className="flex items-center gap-2"><Check size={16} strokeWidth={1.7} className="text-link" />First export with no watermark</li>
        <li className="flex items-center gap-2"><Check size={16} strokeWidth={1.7} className="text-link" />Every format and feature</li>
        <li className="flex items-center gap-2"><Check size={16} strokeWidth={1.7} className="text-link" />No time limit, no card</li>
      </ul>
      <p className="mt-3 text-[15px] font-medium">Drop in your first photos to start.</p>
    </section>
  );
}

export const LIST_PROMPT_KEY = "gravity-pants:aimante-prompt-dismissed";

// Invites workspaces with a reel but no brand page to list on Aimanté via the normal Share step (permission and review included).
export function ListOnAimante({ adId, onClose }: { adId: string; onClose: () => void }) {
  return (
    <section data-cta="ads-aimante-prompt" className="relative mt-8 flex flex-col gap-4 rounded-sm bg-card px-5 py-5 shadow-card sm:flex-row sm:items-center">
      <button type="button" onClick={onClose} aria-label="Not now" className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-secondary-text">
        <X size={18} strokeWidth={1.7} />
      </button>
      <div className="flex-1 pr-8">
        <h2 className="text-[19px] font-bold tracking-[-0.02em]">List your brand on Aimanté</h2>
        <p className="mt-1 text-[15px] text-secondary-text">Your reels already qualify. Get a free brand page where shoppers find brands by mood, with visits sent straight to your shop. We review every page before it goes live.</p>
      </div>
      <Link to="/app/ad/$id/share" params={{ id: adId }} data-cta="ads-aimante-list" className="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-primary px-5 text-[15px] font-medium text-primary-foreground">List my brand</Link>
    </section>
  );
}

