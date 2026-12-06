import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Card } from "@/components/admin/AdminShell";
import { cn } from "@/lib/utils";

/** Admin settings card that starts closed; content stays mounted so unsaved edits survive collapsing.
 *  `bleed` drops the card padding so a full-width list can run edge to edge beneath the header. */
export function CollapsibleCard({ title, sub, className, children, bleed = false }: { title: ReactNode; sub?: ReactNode; className?: string; children: ReactNode; bleed?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className={bleed ? "p-0 sm:p-0" : ""}>
        <section aria-labelledby={id}>
          <div className={bleed ? "px-4 pb-3 pt-4 sm:px-5 sm:pb-4 sm:pt-5" : undefined}>
            <h2 id={id}>
              <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-lg py-1 text-left text-[17px] font-semibold">
                <ChevronDown strokeWidth={1.7} className={cn("size-4 shrink-0 text-icon transition-transform motion-reduce:transition-none", !open && "-rotate-90")} />
                {title}
              </CollapsibleTrigger>
            </h2>
            {sub && <div className="mt-1 pl-6 text-[13px] text-secondary-text">{sub}</div>}
          </div>
          <CollapsibleContent forceMount className="data-[state=closed]:hidden">
            <div className={cn(bleed ? undefined : "mt-4", className)}>{children}</div>
          </CollapsibleContent>
        </section>
      </Card>
    </Collapsible>
  );
}
