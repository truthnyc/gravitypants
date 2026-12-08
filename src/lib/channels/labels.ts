export const formatLabel = (ratio: string) => ({ "4:5": "4:5 vertical", "9:16": "9:16 vertical", "1:1": "1:1 square", "16:9": "16:9 widescreen", "5:4": "5:4 landscape" })[ratio] ?? "Custom size";
export type ChannelIssue = { message: string; button: string; action: "connect" | "edit" };
export function channelIssues(s: { needsReconnect: boolean; missingPermissions?: boolean; adAccountId: string | null; pageId: string | null; pixelId: string | null }): ChannelIssue | null {
  if (s.needsReconnect) return { message: "Your Meta sign-in is no longer valid.", button: "Reconnect", action: "connect" };
  if (s.missingPermissions) return { message: "Meta hasn't shared all the access needed for your connection.", button: "Reconnect and allow access", action: "connect" };
  if (!s.adAccountId || !s.pageId) return { message: "Choose an ad account and Facebook Page.", button: "Finish setup", action: "edit" };
  if (!s.pixelId) return { message: "No pixel selected. Choose one to track purchases.", button: "Choose a pixel", action: "edit" };
  return null;
}

/** Unknown permission lookup stays unknown; only confirmed missing grants need renewed consent. */
export function missingMetaPermissions(permissions: unknown): boolean {
  if (!Array.isArray(permissions)) return false;
  const granted = new Set(permissions.flatMap((p: unknown) => p && typeof p === "object" && "permission" in p && "status" in p && p.status === "granted" ? [p.permission] : []));
  return ["ads_read", "business_management", "pages_show_list", "instagram_basic"].some((p) => !granted.has(p));
}
