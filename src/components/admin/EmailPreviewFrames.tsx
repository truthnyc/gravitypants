import { useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Sandboxed email preview (no scripts, no same-origin) at desktop and phone widths. */
export function EmailPreviewFrames({ html, title = "Email preview" }: { html: string; title?: string }) {
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  return <div className="space-y-2">
    <div role="tablist" aria-label="Preview width" className="flex w-fit gap-1 rounded-lg bg-control-fill p-1">
      <Button role="tab" aria-selected={width === "desktop"} variant={width === "desktop" ? "outline" : "ghost"} size="sm" onClick={() => setWidth("desktop")}><Monitor className="size-4" strokeWidth={1.7} />Desktop</Button>
      <Button role="tab" aria-selected={width === "phone"} variant={width === "phone" ? "outline" : "ghost"} size="sm" onClick={() => setWidth("phone")}><Smartphone className="size-4" strokeWidth={1.7} />Phone</Button>
    </div>
    <div className="overflow-x-auto rounded border border-border bg-control-fill p-2">
      <iframe title={`${title} · ${width}`} sandbox="" className="mx-auto block h-[28rem] rounded bg-card" style={{ width: width === "phone" ? 375 : "100%", maxWidth: "100%" }} srcDoc={html} />
    </div>
  </div>;
}
