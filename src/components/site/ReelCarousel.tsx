import { ConceptReelNotice } from "@/components/directory/ConceptReelNotice";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { BrandProfileLink } from "./BrandPreview";
import { Link } from "@tanstack/react-router";
import { CAROUSEL_SPEED_DEFAULT, carouselSpeed } from "@/lib/site/homepage";

export type CarouselItem = {
  key: string;
  media: (hidden: boolean) => ReactNode;
  title: ReactNode;
  detail: ReactNode;
  /** Watch page slug (/reels/<slug>). */
  watch?: string | undefined;
  visit?: { slug: string; label: string } | { href: string; label: string } | undefined;
};

/** The home page "Made with Gravity Pants" band: grey band, 250px figures, alternate ones lower, a loop that pauses on hover/focus. */
export function ReelCarousel({ items, label, loop = true, speedSeconds = CAROUSEL_SPEED_DEFAULT }: { items: CarouselItem[]; label: string; loop?: boolean; speedSeconds?: number }) {
  const looping = loop && items.length >= 5;
  const list = looping ? [...items, ...items] : items;
  return (
    <div className={`home-example-viewport${looping ? "" : " home-example-static"}`} aria-label={label}>
      <div className="home-example-track" style={looping ? { animationDuration: `${carouselSpeed(speedSeconds)}s` } : undefined}>
        {list.map((it, i) => {
          const hidden = i >= items.length;
          return (
            <figure key={`${it.key}-${i}`} className="home-example-figure" inert={hidden} aria-hidden={hidden || undefined}>
              {it.media(hidden)}
              <figcaption>
                <b>{it.title}</b>
                <span>{it.detail}</span>
                {it.watch && (
                  <Link className="showcase-visit" to="/reels/$slug" params={{ slug: it.watch }} tabIndex={hidden ? -1 : undefined}>
                    Watch <ArrowRight size={13} strokeWidth={1.7} />
                  </Link>
                )}
                <ConceptReelNotice brandName={it.visit?.label ?? (typeof it.title === "string" ? it.title : undefined)} />
                {it.visit && "href" in it.visit && (
                  <a className="showcase-visit" href={it.visit.href} tabIndex={hidden ? -1 : undefined}>
                    {it.visit.label} <ArrowUpRight size={13} strokeWidth={1.7} />
                  </a>
                )}
                {it.visit && "slug" in it.visit && (
                  <BrandProfileLink className="showcase-visit" slug={it.visit.slug} cta="carousel-brand-profile" tabIndex={hidden ? -1 : undefined}>
                    {it.visit.label} <ArrowRight size={13} strokeWidth={1.7} />
                  </BrandProfileLink>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}
