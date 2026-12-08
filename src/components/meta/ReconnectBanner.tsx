import { Button } from "@/components/ui/button";

/** Shown when Meta reports the saved access is no longer valid (error 190). */
export function ReconnectBanner({ onReconnect, busy }: { onReconnect?: () => void; busy?: boolean }) {
  return (
    <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-destructive/20 bg-destructive/5 p-3">
      <p className="text-[13px] text-destructive">Meta access has expired or was removed. Reconnect to keep publishing, managing and reporting on your ads.</p>
      {onReconnect ? <Button size="sm" onClick={onReconnect} disabled={busy}>Reconnect</Button> : <Button size="sm" asChild><a href="/app/brand-home">Reconnect</a></Button>}
    </div>
  );
}
