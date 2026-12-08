import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMetaNav } from "./reporting.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";

/** Active workspace, or null on the server and when signed out (never throws during render). */
function currentWorkspace(): string | null {
  if (typeof window === "undefined") return null;
  try { return getWorkspaceId(); } catch { return null; }
}

/** True when this workspace has Meta connected; drives the "Meta Ads" menu link. */
export function useMetaConnected(enabled = true) {
  const load = useServerFn(getMetaNav);
  const ws = enabled ? currentWorkspace() : null;
  const q = useQuery({ queryKey: ["meta-nav", ws], enabled: !!ws, staleTime: 5 * 60_000, queryFn: () => load({ data: { workspaceId: ws! } }), retry: false });
  return !!q.data?.connected;
}
