// Pure Meta Ads connection rules (browser- and server-safe).
/** Single Graph API version for the login dialog and every Meta call. */
export const META_API_VERSION = "v26.0";
export const META_CALLBACK_PATH = "/api/public/meta/callback";
/** Fixed redirect registered in the Meta dashboard; never derived from the request. */
export const META_REDIRECT_URI = `https://gravitypants.com${META_CALLBACK_PATH}`;
export const META_DELETION_STATUS_PATH = "/meta-deletion-status";

/** Canonical status URL sent to Meta; tracking parameters must never be added. */
export const metaDeletionStatusUrl = (code: string) => `https://gravitypants.com${META_DELETION_STATUS_PATH}?code=${encodeURIComponent(code)}`;

const ALLOWED = /^https:\/\/((www\.)?gravitypants\.com|(www\.)?aimante\.co|[a-z0-9-]+\.lovable\.app)$|^http:\/\/localhost:8080$/;
/** Only our own sites may receive the Meta sign-in code. */
export const isAllowedOrigin = (origin: string) => ALLOWED.test(origin);

/** Public login URL: app id, login configuration id and state only, never the app secret. */
export function metaDialogUrl(o: { appId: string; configId: string; state: string }) {
  const p = new URLSearchParams({
    client_id: o.appId,
    config_id: o.configId,
    redirect_uri: META_REDIRECT_URI,
    state: o.state,
    response_type: "code",
    override_default_response_type: "true",
  });
  return `https://www.facebook.com/${META_API_VERSION}/dialog/oauth?${p}`;
}

export type MetaAssets = {
  adAccounts: { id: string; name: string; currency?: string; status?: number }[];
  pages: { id: string; name: string }[];
  instagram: { id: string; name: string; pageId: string }[];
  pixels: { id: string; name: string; adAccountId: string }[];
};

/** Instagram is optional; only show identities linked to the chosen shared Page. */
export const instagramForPage = (assets: MetaAssets, pageId: string) => assets.instagram.filter((account) => !pageId || account.pageId === pageId);

/** Picks the asset automatically when the brand shared exactly one. */
export const onlyOne = <T extends { id: string }>(list: T[]): T | null => (list.length === 1 ? list[0] ?? null : null);

/** Ad account ids are "act_<digits>". */
export const isAdAccountId = (s: string) => /^act_\d{1,30}$/.test(s);
export const isMetaId = (s: string) => /^\d{1,30}$/.test(s);
