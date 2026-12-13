import { Link } from "@tanstack/react-router";
import { AlertTriangle } from "lucide-react";
import { placeholderBlockMessage, type PlaceholderIssue } from "@/lib/stillframe/placeholder-text";
import { REEL_FORMATS } from "@/lib/stillframe/format-settings";

export function PlaceholderBlockNotice({ issues, editId }: { issues: PlaceholderIssue[]; editId: string | null }) {
  if (!issues.length) return null;
  const photos = [...new Set(issues.map((issue) => issue.photo))];
  return <div role="alert" className="flex max-w-full items-start gap-2 rounded border border-ap-amber/30 bg-ap-amber-soft p-3 text-[13px] text-ap-ink">
    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ap-amber" strokeWidth={1.7} />
    <div className="min-w-0">
      <p>{placeholderBlockMessage(photos)}</p>
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
        {issues.map((issue) => <li key={`${issue.photo}-${issue.panel}-${issue.format ?? "base"}`}>
          {editId ? <Link to="/app/ad/$id/edit" params={{ id: editId }} search={{ frame: issue.photo, panel: issue.panel, ...REEL_FORMATS.filter((format) => format === issue.format).map((format) => ({ format }))[0] }} className="font-medium text-ap-blue hover:underline">
            Photo {issue.photo} · {issue.panel === "headline" ? "Headline" : "Subline"}{issue.format ? ` · ${issue.format}` : ""}
          </Link> : <span>Photo {issue.photo} · {issue.panel === "headline" ? "Headline" : "Subline"}</span>}
        </li>)}
      </ul>
    </div>
  </div>;
}