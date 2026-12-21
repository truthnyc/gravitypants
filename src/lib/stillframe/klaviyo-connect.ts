// Plain reasons a Klaviyo connection can fail, shared by the server check and its tests.
// Klaviyo's own response text stays in the server log; only these sentences reach the screen.

/** Null when the pasted text could be a private key; otherwise what is wrong with it. */
export function klaviyoKeyProblem(raw: string): string | null {
  const key = raw.trim();
  if (!key) return "Paste your Klaviyo private API key.";
  if (!key.startsWith("pk_")) {
    return /^[A-Za-z0-9]{6}$/.test(key)
      ? "That's your public key (site ID). Use a private API key instead — it starts with pk_."
      : "That isn't a Klaviyo private API key. Private keys start with pk_.";
  }
  if (/\s/.test(key)) return "That key has a space or line break in it. Copy it again from Klaviyo and paste the whole key.";
  if (!/^pk_[A-Za-z0-9_-]{10,200}$/.test(key)) return "That key looks incomplete. Copy it again from Klaviyo and paste the whole key.";
  return null;
}

/** What Klaviyo's answer to the key check means, by HTTP status. */
export function klaviyoCheckProblem(status: number): string {
  if (status === 401) return "Klaviyo didn't recognise that key. It may have been deleted or only partly copied. Create a new private key and paste the whole key.";
  if (status === 403) return "Klaviyo recognised the key, but it is missing a permission. Give it Accounts: Read and Images: Full access, then try again.";
  if (status === 429) return "Klaviyo is busy right now. Wait a minute, then try again.";
  if (status >= 500) return "Klaviyo is having trouble right now. Try again in a few minutes.";
  return `Klaviyo gave an unexpected answer (${status}). Try again.`;
}

export const KLAVIYO_CONNECT_PROBLEMS = {
  noAccess: "You don't have access to this account. Switch to the right account and try again.",
  notTeam: "Connecting Klaviyo is part of the Team plan, and this account isn't on Team.",
  notAdmin: "Only account owners and admins can change the Klaviyo connection.",
  unreachable: "We couldn't reach Klaviyo. Check your connection and try again.",
  notSetUp: "Klaviyo connections aren't switched on for Gravity Pants yet. Contact support.",
  notSaved: "Klaviyo accepted the key, but we couldn't save the connection on our side. Try again.",
  notRemoved: "We couldn't remove the Klaviyo connection on our side. Try again.",
  sendNotTeam: "Sending to Klaviyo is part of the Team plan, and this account isn't on Team.",
  keyUnreadable: "The saved Klaviyo key can no longer be read. Disconnect Klaviyo in Channels and connect it again.",
  sendUnknown: "We couldn't finish sending to Klaviyo. Refresh the page, sign in again if asked, and try once more.",
  disconnectUnknown: "We couldn't finish disconnecting Klaviyo. Refresh the page, sign in again if asked, and try once more.",
  unknown: "We couldn't finish connecting Klaviyo. Refresh the page, sign in again if asked, and try once more.",
} as const;
