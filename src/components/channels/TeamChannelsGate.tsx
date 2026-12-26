import type { ReactNode } from "react";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openUpgrade, usePlanAccess } from "@/lib/stillframe/plan";

export function TeamChannelsGate({ children, title = "Channels" }: { children: ReactNode; title?: string }) {
  const access = usePlanAccess();
  if (access.isPending) return <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-10"><div className="h-24 animate-pulse rounded bg-control-fill" aria-label="Loading plan" /></main>;
  if (!access.canUse("channels")) return <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-10">
    <h1 className="text-[28px] font-semibold">{title}</h1>
    <div className="mt-8 max-w-xl space-y-4">
      <LockKeyhole className="size-6 text-secondary-text" strokeWidth={1.7} />
      <h2 className="text-[19px] font-semibold">Available on Team</h2>
      <p className="text-[14px] text-secondary-text">Connect Shopify, Klaviyo, Campaign Monitor, Meta Ads and Google Ads, send reels or create email drafts and see channel results with the Team plan. Your reels and downloads stay available on your current plan.</p>
      <Button onClick={() => openUpgrade("channels")}>Upgrade to Team</Button>
    </div>
  </main>;
  return children;
}