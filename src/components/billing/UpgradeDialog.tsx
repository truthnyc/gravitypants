import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { closeUpgrade, FREE_EXPORTS, useUpgradeFeature, type Feature } from "@/lib/stillframe/plan";
import { PLAN_LIMITS, SEAT_LINE, TRIAL, planById } from "@/lib/stillframe/plans-config";
import { TeamTrialButton } from "./TeamTrial";

const TEAM_ONLY: Feature[] = ["channels", "team_sharing", "html5", "priority_support", "seats"];

const L = PLAN_LIMITS;
const team = planById("team");
// Every number and plan name here comes from the plan file.
const COPY: Record<Feature, { title: string; body: string }> = {
  channels: { title: `Channels and Results are part of ${team.name}`, body: "Connect Shopify, Klaviyo, Meta Ads and Google Ads, send reels to product pages, email libraries and ad accounts, and track their results. Meta and Google bill your advertising spend directly." },
  export: { title: "You've used your exports", body: `The ${TRIAL.name} plan includes ${FREE_EXPORTS} exports. Pick a plan to keep exporting. Paid plans can also add packs of extra exports.` },
  gif: { title: "Animated GIFs come with a paid plan", body: "Every paid plan saves your reels as GIFs as well as videos." },
  brand_kits: { title: "You've reached your plan's brand kits", body: `${TRIAL.name} has no named brand kits, Starter includes ${L.starter.namedKits} with its own text style and voice, and ${team.name} has unlimited kits shared with your teammates.` },
  templates: { title: "Templates come with a paid plan", body: "Save a reel's look as a template and reuse it with new photos." },
  team_sharing: { title: `Sharing is part of the ${team.name} plan`, body: `On ${team.name}, you and up to ${L.team.seats - 1} teammates share brand kits, templates and ${L.team.exports} exports a month. ${SEAT_LINE}.` },
  brand_stats: { title: "Organic results come with a paid plan", body: "See views, saves and website clicks for every reel, and which moods work best." },
  html5: { title: `HTML5 is on ${team.name}`, body: "Export an HTML5 version of your reel for display ads and websites." },
  export_packs: { title: "Export packs come with a paid plan", body: "Choose a plan first. Every paid plan can add packs of 5, 10 or 20 extra exports that never expire." },
  ai_copy: { title: "AI writing comes with a paid plan", body: "On every paid plan, Suggest headline and Suggest subline write three options for each frame from your photo, your brand voice and your creative brief." },
  priority_support: { title: `Priority support is part of the ${team.name} plan`, body: `${team.name} customers get a reply within 6 hours.` },
  link_drafts: { title: "You've used your product-link drafts", body: `${TRIAL.name} includes ${L.free.linkDrafts} product-link draft in total, Starter ${L.starter.linkDrafts} a month, and ${team.name} has no limit.` },
  seats: { title: `Extra seats are part of the ${team.name} plan`, body: `${team.name} includes ${L.team.seats} seats. ${SEAT_LINE}.` },
};

export function UpgradeDialog() {
  const f = useUpgradeFeature();
  const c = f ? COPY[f] : null;
  return (
    <Dialog open={!!f} onOpenChange={(o) => !o && closeUpgrade()}>
      <DialogContent className="w-[calc(100vw-24px)] rounded-sm sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="text-[17px]">{c?.title}</DialogTitle>
          <DialogDescription className="text-[14px]">{c?.body}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="plain" className="h-11 lg:h-9" onClick={closeUpgrade}>Not now</Button>
          <Button asChild variant={f && TEAM_ONLY.includes(f) ? "plain" : "default"} className="h-11 lg:h-9" onClick={closeUpgrade}>
            <Link to="/pricing">See plans</Link>
          </Button>
          {f && TEAM_ONLY.includes(f) && <TeamTrialButton source="upgrade_prompt" className="h-11 lg:h-9" onStarted={closeUpgrade} />}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
