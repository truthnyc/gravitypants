import { createContext, useContext, type ReactNode } from "react";
import { useMyWorkspaces } from "@/components/stillframe/WorkspaceSwitcher";
import { peekWorkspaceId } from "@/lib/stillframe/workspace";

const ChannelWorkspace = createContext<string | null | undefined>(undefined);

/** Uses the switcher's existing membership query, including single-workspace accounts. */
export function ChannelWorkspaceProvider({ children }: { children: ReactNode }) {
  const { data } = useMyWorkspaces();
  const name = data?.find((workspace) => workspace.id === peekWorkspaceId())?.name ?? null;
  return <ChannelWorkspace.Provider value={name}>{children}</ChannelWorkspace.Provider>;
}

/** Outside Channels this renders nothing, so shared dialogs keep their existing presentation. */
export function ChannelWorkspaceLabel() {
  const name = useContext(ChannelWorkspace);
  if (name === undefined) return null;
  return <p className="min-h-5 min-w-0 break-all text-[13px] text-secondary-text" title={name ?? undefined} aria-live="polite" data-testid="channel-workspace">
    {name === null ? <span className="sr-only">Loading workspace…</span> : <>Workspace: {name}</>}
  </p>;
}