/** Connections, channel publishing and unified Results require the workspace's Team entitlement. */
export function hasTeamChannels(entitlements: { team: boolean } | undefined): boolean {
  return entitlements?.team === true;
}