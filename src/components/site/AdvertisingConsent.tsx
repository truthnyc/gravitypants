import { useEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { createPortal } from 'react-dom';
import { Cookie } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { AD_NOTICE, CONSENT_KEY, advertisingAllowed, appendChoice, lookupAdRegion, parseConsent, pixelPageAllowed, requiresConsent } from '@/lib/site/ad-consent';
import { revokePixel, trackPixelPage } from '@/lib/site/meta-pixel';
import { reportAimanteVisit, revokeGoogleAds } from '@/lib/site/google-ads';

function revokeAll() { revokePixel(); revokeGoogleAds(); }

export function AdvertisingConsent({ pathname }: { pathname: string }) {
  const [ready, setReady] = useState(false);
  const [region, setRegion] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const previousFocus = useRef<HTMLElement | null>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState(false);
  const [eligible, setEligible] = useState(false);
  // Saved choices use the footer, or a compact icon when this page has no footer. Undecided choices keep the pill.
  const [chosen, setChosen] = useState(false);
  const [slot, setSlot] = useState<Element | null>(null);
  useEffect(() => {
    const find = () => setSlot(document.querySelector('[data-cookie-settings-slot][data-cookie-ready]'));
    find();
    window.addEventListener('cookie-settings-slot-ready', find);
    return () => window.removeEventListener('cookie-settings-slot-ready', find);
  }, [pathname, ready]);
  useEffect(() => {
    const allowed = pixelPageAllowed(window.location.hostname, pathname);
    setEligible(allowed);
    if (!allowed) { revokeAll(); return; }
    let active = true;
    void lookupAdRegion().then(value => { if (active) { setRegion(value); setReady(true); } });
    return () => { active = false; };
  }, [pathname]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key === CONSENT_KEY) setRevision(n => n + 1); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => {
    if (!ready || !eligible) return;
    let record;
    try { record = parseConsent(localStorage.getItem(CONSENT_KEY)); } catch { revokeAll(); setOpen(true); return; }
    const choice = record?.choices.at(-1);
    setChosen(!!choice);
    const optOut = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true || navigator.doNotTrack === '1';
    let active = true;
    // Google reads the ad click identifier from the address, so it goes first; the Pixel then
    // strips query strings before Meta sees the page.
    if (advertisingAllowed(region, choice, optOut)) void reportAimanteVisit(window.location.hostname).then(() => { if (active) trackPixelPage(pathname); });
    else revokeAll();
    if (!choice && requiresConsent(region)) setOpen(true);
    return () => { active = false; };
  }, [ready, eligible, region, revision, pathname]);
  function choose(accept: boolean) {
    try {
      const record = appendChoice(parseConsent(localStorage.getItem(CONSENT_KEY)), accept, region);
      localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
      if (!accept) revokeAll();
      setError(false); setOpen(false); setRevision(n => n + 1);
    } catch { revokeAll(); setError(true); }
  }
  if (!ready || !eligible) return null;
  return <>
    {chosen && slot?.isConnected
      ? createPortal(<button ref={settingsButton} type="button" data-cta="cookie-settings" className="min-h-0 min-w-0 hover:text-ap-blue" onClick={() => setOpen(true)}>Cookie settings</button>, slot)
      : <Button ref={settingsButton} variant="plain" size="sm" data-cta="cookie-settings" aria-label="Cookie settings" className={`fixed bottom-3 left-3 z-[130] shadow-card${chosen ? ' size-11 p-0' : ''}`} onClick={() => setOpen(true)}>{chosen ? <Cookie size={18} strokeWidth={1.7} aria-hidden="true" /> : 'Cookie settings'}</Button>}
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}><DialogPrimitive.Portal><DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-x-3 bottom-14 z-[130] mx-auto max-w-xl rounded-md border border-border bg-card p-5 text-foreground shadow-popover"
      onOpenAutoFocus={(event) => { previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; event.preventDefault(); (event.currentTarget as HTMLElement).focus(); }}
      onCloseAutoFocus={(event) => { event.preventDefault(); const target = previousFocus.current?.isConnected && previousFocus.current !== document.body ? previousFocus.current : settingsButton.current; target?.focus({ preventScroll: true }); }}>
      <DialogPrimitive.Title asChild><h2 className="text-lg font-semibold">Advertising privacy</h2></DialogPrimitive.Title>
      <p className="mt-2 text-sm leading-relaxed text-secondary-text">{AD_NOTICE}</p>
      <Link to="/privacy" data-cta="advertising-privacy-policy" className="mt-2 inline-block text-sm text-link underline">Privacy policy</Link>
      {error && <p role="alert" className="mt-2 text-sm text-destructive">Your choice could not be saved. Advertising tracking remains off.</p>}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="plain" data-cta="advertising-reject" onClick={() => choose(false)}>Reject</Button>
        <Button variant="plain" data-cta="advertising-accept" onClick={() => choose(true)}>Accept</Button>
      </div>
      <Button variant="link" size="sm" className="mt-2" data-cta="advertising-close" onClick={() => setOpen(false)}>Close</Button>
    </DialogPrimitive.Content></DialogPrimitive.Portal></DialogPrimitive.Root>
  </>;
}