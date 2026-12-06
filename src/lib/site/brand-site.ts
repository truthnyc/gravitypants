import { createIsomorphicFn } from "@tanstack/react-start";
import { getCookie, getRequestHost, getRequestUrl, setCookie } from "@tanstack/react-start/server";
import type { LocationRewrite } from "@tanstack/react-router";
import aimanteCover from "@/assets/site/og-aimante.jpg.asset.json";
import { legacyCategorySlug } from "@/lib/directory/directory";

/** Which brand a visit is on. aimante.co shows the Aimanté directory; everything else is Gravity Pants. */
export type BrandSite = "gravitypants" | "aimante";

export const AIMANTE_ORIGIN = "https://aimante.co";
export const GP_ORIGIN = "https://gravitypants.com";
const AIMANTE_HOSTS = new Set(["aimante.co", "www.aimante.co"]);
const GP_HOSTS = new Set(["gravitypants.com", "www.gravitypants.com"]);
/** Preview override: ?brand=aimante (remembered in this cookie), ?brand=gravitypants turns it off. */
export const BRAND_COOKIE = "gp_brand_preview";

const hostOf = (host: string | null | undefined) => (host ?? "").toLowerCase().split(":")[0] ?? "";
export const isAimanteHost = (host: string | null | undefined) => AIMANTE_HOSTS.has(hostOf(host));
export const isGravityPantsHost = (host: string | null | undefined) => GP_HOSTS.has(hostOf(host));

export function siteForHost(host: string | null | undefined): BrandSite {
  return isAimanteHost(host) ? "aimante" : "gravitypants";
}

/** Real domains always win; any other host (Lovable preview, localhost) may use the override. */
export function resolveSite(host: string, brandParam: string | null, cookie: string | null | undefined): BrandSite {
  if (isAimanteHost(host)) return "aimante";
  if (isGravityPantsHost(host)) return "gravitypants";
  if (brandParam === "aimante") return "aimante";
  if (brandParam === "gravitypants") return "gravitypants";
  return cookie === "aimante" ? "aimante" : "gravitypants";
}

const isSiteParam = (v: string | null | undefined) => v === "aimante" || v === "gravitypants";

const COOKIE_AGE = 60 * 60 * 24 * 30;

const readCookie = createIsomorphicFn()
  .server(() => {
    // On the first preview visit the cookie isn't sent yet, so the request's own ?brand= counts too.
    try { const v = getRequestUrl().searchParams.get("brand"); return isSiteParam(v) ? v! : getCookie(BRAND_COOKIE); } catch { return undefined; }
  })
  .client(() => document.cookie.split("; ").find((c) => c.startsWith(`${BRAND_COOKIE}=`))?.split("=")[1]);

/** Remembers ?brand=… so later pages in the preview keep the same brand. */
const writeCookie = createIsomorphicFn()
  .server((v: string) => { try { setCookie(BRAND_COOKIE, v, { path: "/", maxAge: COOKIE_AGE, sameSite: "lax" }); } catch { /* outside a request */ } })
  .client((v: string) => { document.cookie = `${BRAND_COOKIE}=${v}; path=/; max-age=${COOKIE_AGE}; samesite=lax`; });

export function siteForUrl(url: URL): BrandSite {
  const param = url.searchParams.get("brand");
  if ((param === "aimante" || param === "gravitypants") && !isAimanteHost(url.host) && !isGravityPantsHost(url.host)) writeCookie(param);
  return resolveSite(url.host, param, readCookie());
}

export const currentSite = createIsomorphicFn()
  .server(() => {
    try { return siteForUrl(getRequestUrl({ xForwardedHost: true })); } catch { /* outside a request */ }
    try { return siteForHost(getRequestHost({ xForwardedHost: true })); } catch { return "gravitypants" as BrandSite; }
  })
  .client(() => siteForUrl(new URL(window.location.href)));

/** True for the public paths that belong to Aimanté. */
export function isAimantePath(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  return p === "/" || p === "/join" || p === "/about" || p === "/brands" || p === "/newsletter/confirmed" || p === "/api/public/newsletter/confirm" || p === "/sign-in" || p === "/sign-up" || p === "/reset" || /^\/(c|mood|b|guides)\/[^/]+$/.test(p) || p === "/guides" || p === "/stage" || /^\/stage\/[^/]+$/.test(p) || p === "/brand-kit" || /^\/badge\/(light|dark)\.svg$/.test(p);
}

/** Public Aimanté URL → the app's internal page. Pure apart from the site check. */
export function aimanteIn(url: URL, site: BrandSite = siteForUrl(url)): URL | undefined {
  if (site !== "aimante") return undefined;
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const out = new URL(url.href);
  // ?brand= is also the Directory's brand filter; only drop the site-preview values.
  if (isSiteParam(out.searchParams.get("brand"))) out.searchParams.delete("brand");
  let m: RegExpMatchArray | null;
  if (p === "/") out.pathname = "/directory";
  else if ((m = p.match(/^\/c\/([^/]+)$/))) { out.pathname = "/directory"; out.searchParams.set("category", decodeURIComponent(m[1] ?? "")); }
  else if ((m = p.match(/^\/mood\/([^/]+)$/))) { out.pathname = "/directory"; out.searchParams.set("mood", decodeURIComponent(m[1] ?? "")); }
  else if ((m = p.match(/^\/b\/([^/]+)$/))) out.pathname = `/directory/${m[1]}`;
  else if (p === "/join" || p === "/about" || p === "/brands" || p === "/guides" || /^\/guides\/[^/]+$/.test(p)) out.pathname = `/aimante${p}`;
  else if (p === "/brand-kit") out.pathname = "/app/account/brand-kit";
  else if (p === "/sign-in") out.pathname = "/signin";
  else if (p === "/sign-up") out.pathname = "/signup";
  else return undefined;
  return out;
}

/** Internal page → the public Aimanté URL. */
export function aimanteOut(url: URL, site: BrandSite = siteForUrl(url)): URL | undefined {
  if (site !== "aimante") return undefined;
  const p = url.pathname;
  const out = new URL(url.href);
  let m: RegExpMatchArray | null;
  if (p === "/directory" || p === "/directory/") {
    const keys = [...url.searchParams.keys()].filter((key) => !["seed", "page"].includes(key) && !key.startsWith("utm_") && !["gclid", "gbraid", "wbraid", "fbclid"].includes(key) && !(key === "brand" && isSiteParam(url.searchParams.get(key))));
    const cat = url.searchParams.get("category");
    const mood = url.searchParams.get("mood");
    if (keys.length === 1 && cat && !cat.includes(",")) { out.pathname = `/c/${encodeURIComponent(legacyCategorySlug(cat) ?? cat)}`; out.searchParams.delete("category"); }
    else if (keys.length === 1 && mood && !mood.includes(",")) { out.pathname = `/mood/${encodeURIComponent(mood)}`; out.searchParams.delete("mood"); }
    else out.pathname = "/";
  } else if ((m = p.match(/^\/directory\/category\/([^/]+)$/))) out.pathname = `/c/${m[1]}`;
  else if ((m = p.match(/^\/directory\/([^/]+)$/))) out.pathname = `/b/${m[1]}`;
  else if ((m = p.match(/^\/aimante\/(join|about|brands|guides(?:\/[^/]+)?)\/?$/))) out.pathname = `/${m[1]}`;
  else if (p === "/app/account/brand-kit") out.pathname = "/brand-kit";
  else if (p === "/signin") out.pathname = "/sign-in";
  else if (p === "/signup") out.pathname = "/sign-up";
  else return undefined;
  return out;
}

export const aimanteRewrite: LocationRewrite = {
  input: ({ url }) => aimanteIn(url),
  output: ({ url }) => aimanteOut(url),
};

/**
 * Cross-domain redirects for the real domains only (previews never redirect):
 * aimante.co → gravitypants.com for anything that isn't an Aimanté page;
 * gravitypants.com/directory… → the matching aimante.co page.
 */
export function domainRedirect(href: string, forwardedHost?: string | null): string | null {
  const url = new URL(href);
  if (forwardedHost) url.host = hostOf(forwardedHost);
  if (isAimanteHost(url.host)) {
    if (url.pathname.startsWith("/directory")) {
      const out = aimanteOut(url, "aimante");
      return out ? `${AIMANTE_ORIGIN}${out.pathname}${out.search}` : null;
    }
    if (isAimantePath(url.pathname)) return null;
    // Signed-in account pages stay on aimante.co: the session lives per domain.
    if (/^\/app\/account(\/|_|$)/.test(url.pathname)) return null;
    return `${GP_ORIGIN}${url.pathname}${url.search}`;
  }
  if (isGravityPantsHost(url.host) && (/^\/directory\/?$/.test(url.pathname) || /^\/directory\/[^/]+\/?$/.test(url.pathname))) {
    const out = aimanteOut(url, "aimante");
    return out ? `${AIMANTE_ORIGIN}${out.pathname}${out.search}` : AIMANTE_ORIGIN;
  }
  return null;
}

/** Head tags for an Aimanté page: its own origin, canonical and share image. */
export function aimanteHead({ path, title, description, image = `${AIMANTE_ORIGIN}${aimanteCover.url}` }: { path: string; title: string; description: string; image?: string }) {
  const url = `${AIMANTE_ORIGIN}${path}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:site_name", content: "Aimanté" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { property: "og:image", content: image },
      { property: "og:image:alt", content: title },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

/** Only the real brand domains may be indexed; lovable.app and previews get noindex so search sees one copy. */
export const isIndexedHost = createIsomorphicFn()
  .server(() => {
    try { const h = getRequestHost({ xForwardedHost: true }); return isGravityPantsHost(h) || isAimanteHost(h); } catch { return false; }
  })
  .client(() => isGravityPantsHost(window.location.hostname) || isAimanteHost(window.location.hostname));

/**
 * Old Aimanté category links (?category=old-slug on the home page, /c/old-slug, /directory?category=old-slug)
 * go straight to the current /c/ page with one permanent redirect. Returns a path (with query) or null.
 */
export function legacyCategoryRedirect(href: string, forwardedHost: string | null | undefined, cookieHeader: string | null | undefined): string | null {
  const url = new URL(href);
  const host = forwardedHost ? hostOf(forwardedHost) : url.host;
  const cookie = (cookieHeader ?? "").split(/;\s*/).find((c) => c.startsWith(`${BRAND_COOKIE}=`))?.split("=")[1];
  if (resolveSite(host, url.searchParams.get("brand"), cookie) !== "aimante") return null;
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const m = p.match(/^\/c\/([^/]+)$/);
  const raw = m ? decodeURIComponent(m[1] ?? "") : p === "/" || p === "/directory" ? url.searchParams.get("category") : null;
  if (!raw) return null;
  const next = raw.split(",").map((c) => c.trim().toLowerCase()).filter(Boolean).map((c) => legacyCategorySlug(c) ?? c);
  const fixed = [...new Set(next)];
  if (fixed.join(",") === raw.toLowerCase().split(",").map((c) => c.trim()).filter(Boolean).join(",")) return null;
  const rest = new URLSearchParams(url.searchParams);
  rest.delete("category");
  if (isSiteParam(rest.get("brand"))) rest.delete("brand");
  if (fixed.length === 1 && ![...rest.keys()].some((key) => ["q", "brand", "mood", "occasion", "season", "setting"].includes(key))) return `/c/${fixed[0]}${rest.size ? `?${rest.toString()}` : ""}${url.hash}`;
  rest.set("category", fixed.join(","));
  return `/?${rest.toString()}`;
}
