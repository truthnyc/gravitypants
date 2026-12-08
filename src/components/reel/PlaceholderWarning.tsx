import { Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { placeholderWarning } from "@/lib/stillframe/placeholder-text";

/** Shared warning for reels that still hold starter text; used on the reel page and in Publish to Meta. */
export function PlaceholderWarning({ photos, editId }: { photos: number[]; editId: string | null }) {
  if (!photos.length) return null;
  return (
    <div role="alert" className="mt-4 flex items-start gap-2 rounded border border-ap-amber/30 bg-ap-amber-soft p-3 text-[13px]">
      <AlertTriangle size={16} strokeWidth={1.7} className="mt-0.5 shrink-0 text-ap-amber" />
      <p>
        {placeholderWarning(photos)} Replace it before you advertise this reel.{" "}
        {editId ? <Link to="/app/ad/$id/edit" params={{ id: editId }} className="font-medium text-ap-blue hover:underline">Fix the text</Link> : <span>Ask Gravity Pants to update it.</span>}
      </p>
    </div>
  );
}
