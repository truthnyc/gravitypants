import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Card } from "@/components/admin/AdminShell";
import { cn } from "@/lib/utils";

/** Admin settings card that starts closed; content stays mounted so unsaved edits survive collapsing. */
export function CollapsibleCard({ title, sub, className, children }: { title: string; sub?: ReactNode; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card>
        <section aria-labelledby={id}>
          <h2 id={id}>
            <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-lg py-1 text-left text-[17px] font-semibold">
              <ChevronDown strokeWidth={1.7} className={cn("size-4 shrink-0 text-icon transition-transform motion-reduce:transition-none", !open && "-rotate-90")} />
              {title}
            </CollapsibleTrigger>
          </h2>
          {sub && <div className="mt-1 pl-6 text-[13px] text-secondary-text">{sub}</div>}
          <CollapsibleContent forceMount className="data-[state=closed]:hidden">
            <div className={cn("mt-4", className)}>{children}</div>
          </CollapsibleContent>
        </section>
      </Card>
    </Collapsible>
  );
}
