import { createContext, useContext, type ReactNode } from "react";
import { useMyWorkspaces } from "@/components/stillframe/WorkspaceSwitcher";
import { peekWorkspaceId } from "@/lib/stillframe/workspace";

/** undefined = outside Channels; null = still loading; false = only one brand, so nothing to tell apart. */
const ChannelWorkspace = createContext<string | false | null | undefined>(undefined);

/** Same rule as the switcher: the name only helps people who belong to two or more. */
export function channelBrandName(list: { id: string; name: string }[] | undefined, currentId: string | null): string | false | null {
  if (!list) return null;
  if (list.length < 2) return false;
  return list.find((item) => item.id === currentId)?.name ?? false;
}

export function ChannelWorkspaceProvider({ children }: { children: ReactNode }) {
  const { data } = useMyWorkspaces();
  return <ChannelWorkspace.Provider value={channelBrandName(data, peekWorkspaceId())}>{children}</ChannelWorkspace.Provider>;
}

/** Outside Channels this renders nothing, so shared dialogs keep their existing presentation. */
export function ChannelWorkspaceLabel() {
  const name = useContext(ChannelWorkspace);
  if (name === undefined || name === false) return null;
  return <p className="min-h-5 min-w-0 break-all text-[13px] text-secondary-text" title={name ?? undefined} aria-live="polite" data-testid="channel-workspace">
    {name === null ? <span className="sr-only">Loading brand…</span> : <>Brand: {name}</>}
  </p>;
}
