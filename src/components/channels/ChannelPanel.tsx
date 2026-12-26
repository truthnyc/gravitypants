import { useRef, useState, type ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ChannelWorkspaceLabel } from "./ChannelWorkspace";

/** The Manage panel: slides in from the right, full screen on phones. Asks before closing over unsaved changes. */
export function ChannelPanel({ open, onClose, title, description, dirty = false, busy = false, children }: { open: boolean; onClose: () => void; title: string; description: string; dirty?: boolean; busy?: boolean; children: ReactNode }) {
  const [asking, setAsking] = useState(false);
  // The panel has no trigger of its own, so remember the button that opened it and hand focus back on close.
  const opener = useRef<HTMLElement | null>(null);
  const request = (next: boolean) => { if (next || busy) return; if (dirty) setAsking(true); else onClose(); };
  return <Sheet open={open} onOpenChange={request}>
    <SheetContent side="right" onOpenAutoFocus={() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }} onCloseAutoFocus={(e) => { if (opener.current?.isConnected) { e.preventDefault(); opener.current.focus(); } }} className="flex h-full w-full max-w-none flex-col gap-0 p-0 sm:max-w-[460px]">
      <SheetHeader className="space-y-1 border-b border-border px-5 py-4 pr-12 text-left">
        <SheetTitle className="text-[17px]">{title}</SheetTitle>
        <ChannelWorkspaceLabel />
        <SheetDescription className="break-words text-[13px] text-secondary-text">{description}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">{children}</div>
    </SheetContent>
    <AlertDialog open={asking} onOpenChange={setAsking}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle><AlertDialogDescription>The changes you made here haven't been saved.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Keep editing</AlertDialogCancel><AlertDialogAction onClick={() => { setAsking(false); onClose(); }}>Discard changes</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </Sheet>;
}

export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3"><h3 className="text-[13px] font-semibold">{title}</h3>{children}</section>;
}

/** Account facts, one per line; long names wrap instead of overflowing. */
export function PanelFacts({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return <dl className="space-y-2 text-[13px]">{items.map(([label, value]) => <div key={label} className="grid grid-cols-[112px_minmax(0,1fr)] gap-3"><dt className="text-secondary-text">{label}</dt><dd className="min-w-0 break-words">{value}</dd></div>)}</dl>;
}

/** Reconnect and Disconnect live apart from settings, at the bottom of every panel. */
export function ConnectionSection({ note, children }: { note?: string; children: ReactNode }) {
  return <section className="space-y-3 border-t border-border pt-5" data-panel-connection>
    <h3 className="text-[13px] font-semibold">Connection</h3>
    {note && <p className="text-[13px] text-secondary-text">{note}</p>}
    <div className="flex flex-wrap gap-2">{children}</div>
  </section>;
}
