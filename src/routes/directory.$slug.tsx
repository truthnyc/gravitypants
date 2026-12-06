import { ConceptReelNotice } from "@/components/directory/ConceptReelNotice";
import { brandSeo, uniqueProducts } from "@/lib/directory/brand-seo";
import { createFileRoute, notFound, redirect, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { DirectoryGrid, ReelDetail } from "@/components/directory/DirectoryGrid";
import { ReelCarousel } from "@/components/site/ReelCarousel";
import { getBrandPage } from "@/lib/directory/directory.functions";
import type { DirectoryCard } from "@/lib/directory/directory";
import { BrandActions } from "@/components/directory/BrandActions";
import { siteHead } from "@/lib/site/seo";
import { aimanteHead, AIMANTE_ORIGIN } from "@/lib/site/brand-site";
import { SiteReelHeart } from "@/components/site/SiteReelHeart";
import { SiteReelModal } from "@/components/site/SiteReelModal";
import { ReelNavContext, type ReelNav } from "@/components/directory/ReelPopup";
import type { SiteReel } from "@/lib/site/reels";
import { useServerFn } from "@tanstack/react-start";
import { useBrandSite } from "@/components/site/AimanteShell";
import { recordDirectoryReelOpen } from "@/lib/directory/views.functions";
import { recordBrandClick } from "@/lib/directory/brand-stats.functions";
import { AimanteBrandPage } from "@/components/directory/AimanteBrandPage";

const POSTER_RING = "rounded-[6px] shadow-[0_0_0_1px_var(--ap-inner),0_18px_34px_-16px_rgba(29,29,31,.28)]";
/** The poster box takes the reel's own shape, so the ring fits the image on every size. */
const posterFor = (format: string | undefined) =>
  format === "169"
    ? `absolute top-1/2 left-1/2 w-[88%] aspect-[16/9] object-contain -translate-x-1/2 -translate-y-1/2 ${POSTER_RING}`
    : `absolute top-1/2 left-1/2 h-auto w-auto max-h-[72%] max-w-[72%] object-contain -translate-x-1/2 -translate-y-1/2 ${POSTER_RING}`;

const ORIGIN = "https://gravitypants.com";

export const Route = createFileRoute("/directory/$slug")({
  validateSearch: (s: Record<string, unknown>): { from?: string } => (typeof s["from"] === "string" && s["from"] ? { from: s["from"] } : {}),
  loader: async ({ params, context }) => {
    const page = await getBrandPage({ data: { slug: params.slug } });
    if (page.redirect) throw redirect({ to: "/directory/$slug", params: { slug: page.redirect }, statusCode: 301 });
    if (!page.brand) throw notFound();
    return { ...page, site: (context as { site?: string }).site };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData?.brand) return { meta: [{ title: "Not in the Directory right now — Gravity Pants" }, { name: "robots", content: "noindex" }] };
    const b = loaderData.brand;
    const aim = loaderData.site === "aimante";
    // Every gravitypants.com page shares the home page card (og-cover.jpg), so no per-brand image.
    const head = aim ? aimanteHead({
      path: `/b/${params.slug}`,
      ...brandSeo(b.name, uniqueProducts([...loaderData.reels.map((r) => r.title), ...loaderData.siteReels.map((r) => r.title)]), b.description),
      // Every aimante.co page shares the home page card (og-aimante.jpg).
    }) : siteHead({
      path: `/directory/${params.slug}`,
      title: `${b.name} video ads — Gravity Pants Directory`,
      description: b.description || `Reels and video ads by ${b.name}, made with Gravity Pants.`,
    });
    if (!aim) head.meta = [...(head.meta ?? []), { name: "robots", content: "noindex" }]; // gravitypants.com/directory sends visitors to aimante.co
    const ld = {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Organization", name: b.name, url: b.website_url ?? (aim ? `${AIMANTE_ORIGIN}/b/${b.slug}` : `${ORIGIN}/directory/${b.slug}`), ...(b.description ? { description: b.description } : {}) },
        // Permanent per-reel links: the stored files are private and signed links expire.
        ...loaderData.reels.filter((r) => r.uploadDate && (r.video || r.poster)).map((r) => ({
          "@type": "VideoObject",
          name: r.title ? `${b.name} — ${r.title}` : `${b.name} reel`,
          description: r.description || b.description || `A short reel from ${b.name} on Aimanté.`,
          thumbnailUrl: `${ORIGIN}/api/public/reel/${r.reel_id}/poster`,
          contentUrl: `${ORIGIN}/api/public/reel/${r.reel_id}/video`,
          uploadDate: r.uploadDate,
          ...(r.seconds ? { duration: `PT${Math.max(1, Math.round(r.seconds))}S` } : {}),
        })),
        ...loaderData.siteReels.filter((r) => r.uploadDate).map((r) => ({
          "@type": "VideoObject",
          name: r.title ? `${b.name} — ${r.title}` : `${b.name} reel`,
          description: r.description || b.description || `A short reel from ${b.name} on Aimanté.`,
          thumbnailUrl: `${ORIGIN}/api/public/reel/${r.id}/poster`,
          contentUrl: `${ORIGIN}/api/public/reel/${r.id}/video`,
          uploadDate: r.uploadDate,
          ...(r.seconds ? { duration: `PT${Math.max(1, Math.round(r.seconds))}S` } : {}),
        })),
      ],
    };
    return { ...head, scripts: [{ type: "application/ld+json", children: JSON.stringify(ld) }] };
  },
  notFoundComponent: () => (
    <SiteShell>
      <main className="py-24 text-center font-ap">
        <h1 className="text-[28px] font-semibold">This brand isn't in the Directory right now</h1>
        <Link to="/directory" className="mt-4 inline-block text-ap-blue">Search the Directory</Link>
      </main>
    </SiteShell>
  ),
  errorComponent: () => <SiteShell><p className="py-20 text-center">This page couldn't load. Try again.</p></SiteShell>,
  component: BrandPage,
});

function BrandPage() {
  const { brand, reels, siteReels, more, linkedMoods } = Route.useLoaderData();
  const { from } = Route.useSearch();
  const [open, setOpen] = useState<DirectoryCard | null>(null);
  const [openSite, setOpenSite] = useState<SiteReel | null>(null);
  const recordOpen = useServerFn(recordDirectoryReelOpen);
  const site = useBrandSite();
  const track = (reelId: string, kind: "directory" | "site") => {
    void recordOpen({ data: { eventId: crypto.randomUUID(), reelId, kind } }).catch(() => {});
  };
  const openDirectoryReel = (card: DirectoryCard) => { setOpen(card); track(card.reel_id, "directory"); };
  const openSiteReel = (reel: SiteReel) => { setOpenSite(reel); track(reel.id, "site"); };
  const total = reels.length + siteReels.length;
  const ordered = [...reels.map((r) => ({ id: r.reel_id, kind: "directory" as const })), ...siteReels.map((r) => ({ id: r.id, kind: "site" as const }))];
  const current = open ? ordered.findIndex((x) => x.kind === "directory" && x.id === open.reel_id) : openSite ? ordered.findIndex((x) => x.kind === "site" && x.id === openSite.id) : -1;
  const stepTo = (i: number) => {
    const t = ordered[i];
    if (!t) return;
    setOpen(null); setOpenSite(null);
    if (t.kind === "directory") { const c = reels.find((r) => r.reel_id === t.id); if (c) openDirectoryReel(c); }
    else { const r = siteReels.find((x) => x.id === t.id); if (r) openSiteReel(r); }
  };
  const reelNav: ReelNav | null = current >= 0 ? { index: current, total: ordered.length, onPrev: () => stepTo(current - 1), onNext: () => stepTo(current + 1) } : null;
  if (!brand) return null;
  const sizes = new Set([...reels.flatMap((r) => r.formats), ...siteReels.map((r) => r.format)]);
  const initials = brand.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  if (site === "aimante") return <SiteShell>
    <AimanteBrandPage from={from} linkedMoods={linkedMoods} brand={brand} reels={reels} siteReels={siteReels} more={more} onOpen={openDirectoryReel} onOpenSite={openSiteReel} />
    <ReelNavContext.Provider value={reelNav}><ReelDetail card={open} onClose={() => setOpen(null)} />
    <SiteReelModal reel={openSite} onClose={() => setOpenSite(null)} /></ReelNavContext.Provider>
  </SiteShell>;
  return (
    <SiteShell>
      <main className="font-ap text-ap-ink">
        <div className="mx-auto max-w-[1440px] px-6 pt-10 pb-16 sm:px-8 lg:px-10">
          <Link to="/directory" className="inline-flex text-[15px] text-ap-blue">← Directory</Link>
          <header className="mt-10 mb-12 border-b border-ap-hairline pb-10 sm:mt-12 sm:pb-11">
            <div className="grid gap-x-5 gap-y-5 sm:grid-cols-[96px_minmax(0,1fr)] lg:grid-cols-[96px_minmax(0,1fr)_auto] lg:gap-x-6">
              <div className="flex flex-col items-end gap-4 self-start sm:col-start-2 sm:row-start-1 lg:col-start-3">
                <div className="flex items-center gap-1">
                  <BrandActions brandId={brand.id} name={brand.name} />
                </div>
                {brand.website_url && (
                  <a href={brand.website_url} target="_blank" rel="noreferrer" onClick={() => void recordBrandClick({ data: { kind: "brand", id: brand.id } }).catch(() => {})} className="inline-flex items-center gap-1.5 text-[15px] text-ap-blue">
                    Visit {brand.name} <ArrowUpRight className="size-4" strokeWidth={1.7} />
                  </a>
                )}
              </div>
              {brand.logo_url?.startsWith("https://")
                ? <img src={brand.logo_url} alt={`${brand.name} logo`} className="size-24 rounded-lg border border-ap-hairline bg-ap-card object-contain sm:row-start-1 sm:mt-10" />
                : <div className="grid size-24 shrink-0 place-items-center rounded-lg border border-ap-hairline bg-ap-card text-[30px] font-semibold text-ap-ink sm:row-start-1 sm:mt-10">{initials}</div>}
              <div className="min-w-0 sm:col-start-2 sm:row-start-1">
                <p className="text-[15px] font-semibold text-ap-badge">{brand.category}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                <h1 className="text-[clamp(36px,4vw,52px)] leading-[1.05] font-semibold tracking-[-0.035em]">{brand.name}</h1>
                </div>
                {brand.description && <p className="mt-5 max-w-[760px] text-[18px] leading-[1.5] text-ap-body">{brand.description}</p>}<ConceptReelNotice brandName={brand.name} brandSlug={brand.slug} className="max-w-[760px]" />
                {brand.moods.length > 0 && (
                  <p className="mt-3 flex flex-wrap text-[14px] font-medium text-ap-badge" aria-label="Moods">
                    {brand.moods.map((m, i) => <span key={m}>{i > 0 && <span className="mx-1.5 text-ap-muted">·</span>}<Link to="/directory" search={{ mood: m }} className="hover:underline">{m.charAt(0).toUpperCase() + m.slice(1)}</Link></span>)}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap gap-2 text-[13px] nums">
                  {[`${sizes.size} ${sizes.size === 1 ? "size" : "sizes"}`].map((c) => <span key={c} className="rounded-lg bg-ap-panel px-3 py-1.5">{c}</span>)}
                </div>
              </div>
            </div>
          </header>
          <h2 className="mb-5 text-[24px] font-semibold tracking-[-0.02em]">Reels</h2>
          {reels.length > 0 && <DirectoryGrid cards={reels} onOpen={openDirectoryReel} />}
          {siteReels.length > 0 && (
            <ul className={`grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(180px,1fr))] ${reels.length ? "mt-5" : ""}`}>
              {siteReels.map((r) => (
                <li key={r.id} className="relative">
                  <button type="button" onClick={() => openSiteReel(r)} aria-label={`Open ${r.title}`} className="relative block aspect-square w-full overflow-hidden rounded-[8px] bg-ap-panel">
                    {r.poster && <img src={r.poster} alt={`${r.brand} reel thumbnail`} loading="lazy" className={posterFor(r.format)} />}
                  </button>
                  <SiteReelHeart reelId={r.id} name={r.title} />
                  <p className="mt-2.5 truncate text-[14px] font-semibold">{r.title}</p>
                  <p className="truncate text-[12px] text-ap-muted nums">{r.seconds} sec</p>
                </li>
              ))}
            </ul>
          )}
          {total === 0 && <p className="rounded-sm bg-ap-panel px-5 py-10 text-center text-[15px] text-ap-body">No reels yet. Check back soon.</p>}
        </div>
        {more.length > 0 && (
          <section className="home-examples !min-h-0 !gap-6 py-12">
            <h2 className="mx-auto w-full max-w-[1280px] px-6 text-[24px] font-semibold tracking-[-0.02em]">More brands like {brand.name}</h2>
            <ReelCarousel
              label={`More brands like ${brand.name}`}
              items={more.map((m) => ({
                key: m.slug,
                media: (hidden) => (
                  <Link to="/directory" search={{ brand: m.slug }} tabIndex={hidden ? -1 : undefined} className="grid aspect-[9/16] place-items-center overflow-hidden rounded-[14px] bg-ap-panel">
                    {m.poster ? <img src={m.poster} alt={`${m.name} reel thumbnail`} className="max-h-full max-w-full object-contain" /> : null}
                  </Link>
                ),
                title: m.name,
                detail: m.category,
              }))}
            />
          </section>
        )}
      </main>
      <ReelNavContext.Provider value={reelNav}><ReelDetail card={open} onClose={() => setOpen(null)} />
      <SiteReelModal reel={openSite} onClose={() => setOpenSite(null)} /></ReelNavContext.Provider>
    </SiteShell>
  );
}
