// Only these safe reasons reach the connection windows; internal errors stay on the server.
export const SHOPIFY_CONNECT_PROBLEMS = {
  noAccess: "You don't have access to this account. Switch to the right account and try again.",
  notAdmin: "Only account owners and admins can change the Shopify connection.",
  notTeam: "Connecting Shopify is part of the Team plan, and this account isn't on Team.",
  accessCheck: "We couldn't check your account access. Refresh the page and try again.",
  planCheck: "We couldn't check your plan. Refresh the page and try again.",
  invalidShop: "Enter your store's .myshopify.com address, like mystore.myshopify.com. Find it in Shopify admin → Settings → Domains.",
  notSetUp: "Shopify connections aren't available on Gravity Pants yet. Contact support.",
  unknown: "We couldn't start connecting Shopify. Refresh the page, sign in again if asked, and try once more.",
  notRemoved: "We couldn't remove the Shopify connection on our side. Try again. Your store is still connected.",
  disconnectUnknown: "We couldn't finish disconnecting Shopify. Refresh the page, sign in again if asked, and try once more.",
} as const;

type AccessClient = {
  rpc: (fn: "is_workspace_member" | "is_workspace_admin" | "workspace_is_team", args: { _ws: string }) => PromiseLike<{ data: boolean | null; error: unknown }>;
};

/** Preserves owner/admin and Team gates; disconnect remains available after a downgrade. */
export async function shopifyConnectionAccessProblem(sb: AccessClient, workspaceId: string, connecting: boolean): Promise<string | null> {
  const member = await sb.rpc("is_workspace_member", { _ws: workspaceId });
  if (member.error) return SHOPIFY_CONNECT_PROBLEMS.accessCheck;
  if (member.data !== true) return SHOPIFY_CONNECT_PROBLEMS.noAccess;
  const admin = await sb.rpc("is_workspace_admin", { _ws: workspaceId });
  if (admin.error) return SHOPIFY_CONNECT_PROBLEMS.accessCheck;
  if (admin.data !== true) return SHOPIFY_CONNECT_PROBLEMS.notAdmin;
  if (connecting) {
    const team = await sb.rpc("workspace_is_team", { _ws: workspaceId });
    if (team.error) return SHOPIFY_CONNECT_PROBLEMS.planCheck;
    if (team.data !== true) return SHOPIFY_CONNECT_PROBLEMS.notTeam;
  }
  return null;
}