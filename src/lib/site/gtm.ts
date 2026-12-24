import { measurementPageAllowed } from './ad-consent';

/**
 * Google Tag Manager container. The ID is public — it ships inside the page — so it lives
 * here rather than in a secret. Empty means Tag Manager stays off everywhere.
 */
export const GTM_CONTAINER_ID = 'GTM-P66HK9ZR';

/** Where the container comes from, or null when it must stay off for this page. */
export function gtmScriptUrl(host: string, path: string, id = GTM_CONTAINER_ID) {
  if (!id || !measurementPageAllowed(host, path)) return null;
  return `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
}


declare global { interface Window { dataLayer?: unknown[] } }

/**
 * A landing address with a query string (ad click IDs, campaign tags) loads the container
 * straight away, before anything can tidy the address; every other visit waits for the
 * visitor's first sign of life (move, scroll, tap or key) so the container never competes
 * with the first paint.
 */
export function gtmLoadsAtOnce(search: string) {
  return search.replace(/^\?/, '').length > 0;
}

/** What counts as a visitor's first interaction with the page. */
export const FIRST_INTERACTION_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart', 'wheel'] as const;

/** Runs once, on the first interaction seen on the target; returns a function that stops waiting. */
export function onFirstInteraction(target: EventTarget, run: () => void) {
  let done = false;
  const stop = () => { for (const name of FIRST_INTERACTION_EVENTS) target.removeEventListener(name, fire); };
  const fire = () => {
    if (done) return;
    done = true;
    stop();
    run();
  };
  for (const name of FIRST_INTERACTION_EVENTS) target.addEventListener(name, fire, { passive: true });
  return stop;
}

let containerAdded = false;
let lastPath: string | null = null;

/** Loads the container once, then announces every new screen: a route change is not a page load. */
export function trackGtmPage(host: string, path: string) {
  if (typeof window === 'undefined') return;
  const url = gtmScriptUrl(host, path);
  if (!url) return;
  window.dataLayer ??= [];
  if (!containerAdded) {
    containerAdded = true;
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const add = () => {
      const script = document.createElement('script');
      script.async = true;
      script.id = 'gp-gtm';
      script.src = url;
      document.head.appendChild(script);
    };
    if (gtmLoadsAtOnce(window.location.search)) add();
    else onFirstInteraction(window, add);
  }
  if (lastPath === path) return;
  lastPath = path;
  window.dataLayer.push({ event: 'gp_page_view', page_path: path, page_location: `${window.location.origin}${path}` });
}
