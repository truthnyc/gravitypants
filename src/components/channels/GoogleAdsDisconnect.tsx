import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Says plainly what disconnecting removes and what stays in the customer's own Google accounts. */
export function GoogleAdsDisconnect({ open, busy, onCancel, onConfirm }: { open: boolean; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Disconnect Google Ads?</DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-3 pt-1 text-[14px] leading-relaxed text-secondary-text">
              <p>We withdraw our access at Google and delete your saved sign-in and ad account details straight away. The list of videos you sent, the ads made here, their results and the change log are deleted within 30 days.</p>
              <p>Videos already on YouTube and ads already in Google Ads stay in your own accounts. Ads that are on keep running, so pause or delete them in Google Ads, and delete videos in YouTube Studio, if you no longer want them.</p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" disabled={busy} onClick={onCancel}>Keep connected</Button>
          <Button variant="destructive" disabled={busy} onClick={onConfirm}>Disconnect Google Ads</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
