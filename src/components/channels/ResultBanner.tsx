import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
export function ResultBanner({ message, success, step, onRetry, busy }: { message: string; success: boolean; step?: string | undefined; onRetry?: (() => void) | undefined; busy?: boolean | undefined }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return <div role={success ? "status" : "alert"} className={`flex flex-wrap items-center gap-3 rounded-sm border p-4 text-[13px] ${success ? "border-ap-green/20 bg-ap-soft-blue text-foreground" : "border-ap-amber/20 bg-ap-amber-soft text-foreground"}`}>
    <div className="min-w-0 flex-1"><p>{message}</p>{step && <p className="mt-1 text-[12px] text-secondary-text">Step: {step}</p>}</div>
    {!success && onRetry && <Button size="sm" variant="outline" disabled={busy} onClick={onRetry}>Try again</Button>}
    <Button size="icon" variant="ghost" aria-label="Dismiss connection message" onClick={() => setHidden(true)}><X className="size-4" strokeWidth={1.7} /></Button>
  </div>;
}
