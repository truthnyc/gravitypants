import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChannelWorkspaceLabel } from "./ChannelWorkspace";

/** Shown before every trip to Google. Only "Continue to Google" proceeds; closing it cancels. */
export function GoogleAdsNotice({ open, busy, onCancel, onContinue }: { open: boolean; busy: boolean; onCancel: () => void; onContinue: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Before you continue to Google</DialogTitle>
          <ChannelWorkspaceLabel />
          <DialogDescription asChild>
            <div className="space-y-3 pt-1 text-[14px] leading-relaxed text-secondary-text">
              <p>Gravity Pants will ask Google for access to your Google Ads accounts. We use it only to upload the reels you choose to your YouTube channel through Google Ads, create paused ads you ask for, and show you their results.</p>
              <p>We never turn ads on, change budgets you haven't set, or use your Google data for anything else. You can disconnect at any time.</p>
              <p><Link to="/privacy" hash="google-ads" target="_blank" rel="noreferrer" className="text-link hover:underline">Read how we handle Google data</Link></p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
          <Button data-cta="channels-google-ads-continue" disabled={busy} onClick={onContinue}>Continue to Google</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
