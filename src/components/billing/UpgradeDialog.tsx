import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { closeUpgrade, FREE_EXPORTS, useUpgradeFeature, type Feature } from "@/lib/stillframe/plan";

const COPY: Record<Feature, { title: string; body: string }> = {
  channels: { title: "Channels and Results are part of Team", body: "Connect Shopify, Klaviyo and Meta Ads, send reels to product pages and email libraries, and track their results. Meta bills your advertising spend directly." },
  export: { title: "You've used your exports", body: `The Free plan includes ${FREE_EXPORTS} exports. Pick a plan to keep exporting. Paid plans can also add packs of extra exports.` },
  gif: { title: "Animated GIFs come with a paid plan", body: "Every paid plan saves your reels as GIFs as well as videos." },
  brand_kits: { title: "Named brand kits are on Business and Team", body: "Save several kits, each with its own logo, colors, fonts, text style and voice, and put one on any reel in one tap." },
  templates: { title: "Templates come with a paid plan", body: "Save a reel's look as a template and reuse it with new photos." },
  team_sharing: { title: "Sharing is part of the Team plan", body: "On Team, you and up to 4 teammates share brand kits, templates and 150 exports a month." },
  brand_stats: { title: "Organic results are part of Business and Team", body: "See views, saves and website clicks for every reel, and which moods work best." },
  html5: { title: "HTML5 is on Business and Team", body: "Export an HTML5 version of your reel for display ads and websites." },
  export_packs: { title: "Export packs come with a paid plan", body: "Choose a plan first. Every paid plan can add packs of 5, 10 or 20 extra exports that never expire." },
  ai_copy: { title: "AI writing comes with a paid plan", body: "On every paid plan, Suggest headline and Suggest subline write three options for each frame from your photo, your brand voice and your creative brief." },
  priority_support: { title: "Priority support is part of the Team plan", body: "Team customers get a reply within 6 hours." },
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
          <Button asChild className="h-11 lg:h-9" onClick={closeUpgrade}>
            <Link to="/pricing">See plans</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
