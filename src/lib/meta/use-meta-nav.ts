import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMetaNav } from "./reporting.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";

/** True when this workspace has Meta connected; drives the "Meta Ads" menu link. */
export function useMetaConnected(enabled = true) {
  const load = useServerFn(getMetaNav);
  const q = useQuery({ queryKey: ["meta-nav", getWorkspaceId()], enabled, staleTime: 5 * 60_000, queryFn: () => load({ data: { workspaceId: getWorkspaceId() } }), retry: false });
  return !!q.data?.connected;
}
