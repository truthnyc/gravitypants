// Shared wording for who can do what with Meta ads, used by tooltips, dialogs and server replies.
export const OWNER_ONLY = "Only the account owner can do this.";
export const ADMIN_ONLY = "Only account owners and admins can do this.";
export const ownerOnly = (what: string) => `Only the account owner can ${what}.`;
export const adminOnly = (what: string) => `Only account owners and admins can ${what}.`;
