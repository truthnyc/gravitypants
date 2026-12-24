import { APP_NAV, appNavActive } from "@/lib/app-navigation";
import { PackNudgeBanner, TeamTrialBadge } from "@/components/billing/TeamTrial";
import { useBilling } from "@/lib/stillframe/billing";
import { BusinessOfferBanner } from "@/components/billing/BusinessOffer";
import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { forwardRef, useCallback, useEffect, useRef, useState } from "react";
import { GravityPantsLogo } from "@/components/GravityPantsLogo";
import { AimanteHeader, useBrandSite } from "@/components/site/AimanteShell";
import { MobileMenu } from "@/components/MobileNavMenu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { SHOW_DIRECTORY } from "@/lib/features";
import { useMe } from "@/lib/stillframe/account";
import { usePlanAccess } from "@/lib/stillframe/plan";
import { cn } from "@/lib/utils";
import { HelpMenu } from "@/components/stillframe/HelpMenu";
import { Avatar, UserMenu, menuContent, menuItem, menuLabel } from "@/components/stillframe/UserMenu";
import { WorkspaceSwitcher } from "@/components/stillframe/WorkspaceSwitcher";
import { useSearch } from "@/components/stillframe/search-context";
import { useMetaConnected } from "@/lib/meta/use-meta-nav";
import { mobileHeaderHidden } from "@/lib/site/mobile-header";

type NavItem = { label: string; to: string; exact?: boolean };

const siteNav: NavItem[] = [
  { label: "How it works", to: "/how-it-works" },
  { label: "Features", to: "/features" },
  { label: "Examples", to: "/examples" },
  ...(SHOW_DIRECTORY ? [{ label: "Directory", to: "/directory" }] : []),
  { label: "Pricing", to: "/pricing" },
];
const exploreNav: NavItem[] = [
  { label: "How it works", to: "/how-it-works" },
  { label: "Features", to: "/features" },
  { label: "Examples", to: "/examples" },
  { label: "Pricing", to: "/pricing" },
  { label: "Blog", to: "/blog" },
];
const appNav: NavItem[] = [...APP_NAV];

const navLink = "rounded-lg px-2.5 py-[7px] text-[14px] text-ap-ink transition-colors hover:bg-ap-panel";
const navActive = "bg-ap-soft-blue font-semibold text-ap-blue-strong hover:bg-ap-soft-blue";
const btn = "inline-flex h-9 min-h-0 min-w-0 shrink-0 items-center justify-center whitespace-nowrap rounded-lg px-4 text-[14px] font-medium transition-colors disabled:opacity-60";
const primary = cn(btn, "shrink-0 whitespace-nowrap bg-ap-blue text-ap-card hover:bg-ap-blue-hover");
const secondary = cn(btn, "bg-ap-panel text-ap-ink hover:bg-ap-hairline");

function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(Boolean(session)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signedIn;
}

function isActive(pathname: string, item: NavItem) {
  if (APP_NAV.some((n) => n.to === item.to)) return appNavActive(pathname, item.to);
  return item.exact ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

function NavLinks({ items, pathname }: { items: NavItem[]; pathname: string }) {
  return (
    <>
      {items.map((item) => (
        <Link key={item.to} to={item.to as "/"} className={cn(navLink, isActive(pathname, item) && navActive)}>{item.label}</Link>
      ))}
    </>
  );
}

const MenuButton = forwardRef<HTMLButtonElement, { open: boolean; onToggle: () => void; signedIn: boolean }>(function MenuButton({ open, onToggle, signedIn }, ref) {
  const { data: me } = useMe();
  return (
    <button ref={ref} type="button" className="relative grid size-11 min-h-0 min-w-0 shrink-0 place-items-center rounded-lg text-ap-ink hover:bg-ap-panel lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-menu" onClick={onToggle}>
      {open ? <X size={22} strokeWidth={1.7} /> : <Menu size={22} strokeWidth={1.7} />}
      {signedIn && !open && <span className="absolute -right-1 -bottom-1 rounded-full ring-2 ring-ap-card"><Avatar me={me} size={18} /></span>}
    </button>
  );
});

/** One header for the marketing site and the app (the editor keeps its own). */
export function SiteHeader({ variant, homeHref }: { variant: "site" | "app"; homeHref?: string }) {
  const site = useBrandSite();
  const siteSignedIn = useSignedIn();
  const signedIn = variant === "app" || siteSignedIn;
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const wasOpen = useRef(false);
  useEffect(() => close(), [pathname, close]);
  useEffect(() => {
    if (wasOpen.current && !open) menuButton.current?.focus();
    wasOpen.current = open;
  }, [open]);
  useEffect(() => {
    if (variant !== "site" || site === "aimante") return;
    let previousY = window.scrollY;
    const sync = () => {
      const y = Math.max(0, window.scrollY);
      const fromY = previousY;
      setHidden((current) => mobileHeaderHidden({
        y, previousY: fromY, pageHeight: document.documentElement.scrollHeight, viewportHeight: window.innerHeight,
        hidden: current, mobile: window.innerWidth < 1024,
        pinned: open || !!header.current?.querySelector(":focus-visible"),
      }));
      if (Math.abs(y - previousY) >= 8) previousY = y;
    };
    if (open) setHidden(false);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => { window.removeEventListener("scroll", sync); window.removeEventListener("resize", sync); };
  }, [variant, site, open, pathname]);

  if (site === "aimante") return <AimanteHeader />;
  return (
    <header ref={header} data-scroll-hidden={variant === "site" && hidden ? "true" : "false"} onFocusCapture={() => setHidden(false)} className="site-header sticky top-0 z-50 border-b border-ap-hairline bg-ap-card/[.92] backdrop-blur-[14px] safe-top tracking-[-0.035em]">
      <div className="mx-auto flex h-[63px] max-w-[1280px] items-center gap-3 px-4 max-[399px]:gap-2 md:px-6 lg:gap-5">
        {homeHref ? (
          <a href={homeHref} onClick={close} className="flex min-w-0 shrink-0 items-center text-ap-ink" aria-label="Gravity Pants home">
            <span className="inline-flex max-[371px]:hidden"><GravityPantsLogo size={28} showWordmark wordmarkSize={17} /></span><span className="hidden max-[371px]:inline-flex"><GravityPantsLogo size={28} /></span>
          </a>
        ) : (
          <Link to="/" onClick={close} className="flex min-w-0 shrink-0 items-center text-ap-ink" aria-label="Gravity Pants home">
            <span className="inline-flex max-[371px]:hidden"><GravityPantsLogo size={28} showWordmark wordmarkSize={17} /></span><span className="hidden max-[371px]:inline-flex"><GravityPantsLogo size={28} /></span>
          </Link>
        )}
        {variant === "app" ? <AppBar pathname={pathname} /> : <SiteBar pathname={pathname} signedIn={signedIn} close={close} />}
        <MenuButton ref={menuButton} open={open} onToggle={() => setOpen((v) => !v)} signedIn={signedIn} />
      </div>
      <MobileMenu open={open} signedIn={signedIn} pathname={pathname} close={close} />
      {variant === "app" && <><PackNudgeBanner /><BusinessOfferBanner /></>}
    </header>
  );
}

function SiteBar({ pathname, signedIn, close }: { pathname: string; signedIn: boolean; close: () => void }) {
  return (
    <>
      <nav aria-label="Main" className="hidden items-center gap-1 lg:flex"><NavLinks items={siteNav} pathname={pathname} /></nav>
      <div className="ml-auto flex shrink-0 items-center gap-2 lg:gap-3">
        {signedIn ? (
          <>
            <Link to="/app/reels" className={cn(secondary, "hidden lg:inline-flex")}>Reels</Link>
            <div className="hidden lg:block"><UserMenu websiteMenu /></div>
          </>
        ) : (
          <>
            <Link to="/signin" className="hidden h-9 min-h-0 items-center px-2 text-[14px] text-ap-ink hover:text-ap-blue md:inline-flex">Sign in</Link>
            <Link to="/signup" onClick={close} data-cta="make-first-reel" className={cn(primary, "max-lg:h-11 max-[399px]:px-2.5 max-[399px]:text-[13px]")}>Make your first reel</Link>
          </>
        )}
      </div>
    </>
  );
}

function AppBar({ pathname }: { pathname: string }) {
  const { query, setQuery, submit } = useSearch();
  const { data: access, canUse } = usePlanAccess();
  const metaConnected = useMetaConnected(true);
  // The trial label needs room on laptop widths, so search narrows while a trial runs.
  const trial = !!useBilling().data?.team_trial;
  const navItems = appNav.filter((i) => (i.label !== "Results" || (!!access && canUse("brand_stats")) || metaConnected));
  return (
    <>
      <div className="hidden min-w-0 md:block"><WorkspaceSwitcher /></div>
      <nav aria-label="App" className="hidden items-center gap-1 lg:flex">
        <NavLinks items={navItems} pathname={pathname} />
      </nav>
      <div className="ml-auto flex shrink-0 items-center gap-2 lg:gap-3">
        <form role="search" onSubmit={(e) => { e.preventDefault(); void submit(); }} className="relative hidden lg:block">
          <Search size={15} strokeWidth={1.7} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ap-muted" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search your reels" className={cn("h-9 rounded-lg bg-ap-panel pl-8 pr-3 text-[14px] text-ap-ink placeholder:text-ap-muted focus-visible:outline-none", trial ? "w-[120px] xl:w-[210px]" : "w-[210px]")} />
        </form>
        <TeamTrialBadge />
        <div className="hidden lg:contents"><HelpMenu /><UserMenu /></div>
      </div>
    </>
  );
}

