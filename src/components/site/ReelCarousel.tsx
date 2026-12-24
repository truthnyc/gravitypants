import { ConceptReelNotice } from "@/components/directory/ConceptReelNotice";
import { useRef, useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Pause, Play } from "lucide-react";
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
export function ReelCarousel({ items, label, loop = true, speedSeconds = CAROUSEL_SPEED_DEFAULT, pauseControl = false, pointerCopies = false }: { items: CarouselItem[]; label: string; loop?: boolean; speedSeconds?: number; /** Shows a Pause/Play button that stops the strip and its videos. */ pauseControl?: boolean; /** Keeps the repeated tiles of the loop answering the pointer (for reels that play when pointed at); they stay hidden from the keyboard and screen readers. */ pointerCopies?: boolean }) {
  const looping = loop && items.length >= 5;
  const list = looping ? [...items, ...items] : items;
  const [paused, setPaused] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const toggle = () => {
    const next = !paused;
    setPaused(next);
    // ReelVideo reads data-reels-paused before it resumes, so paused reels stay still while scrolling too.
    viewport.current?.querySelectorAll("video").forEach((v) => {
      if (next) v.pause();
      // Reels that wait for the pointer stay still when the strip starts moving again.
      else if (!pointerCopies && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void v.play().catch(() => {});
    });
  };
  return (
    <>
    <div ref={viewport} className={`home-example-viewport${looping ? "" : " home-example-static"}${paused ? " is-paused" : ""}`} aria-label={label} {...(paused ? { "data-reels-paused": "" } : {})}>
      <div className="home-example-track" style={looping ? { animationDuration: `${carouselSpeed(speedSeconds)}s` } : undefined}>
        {list.map((it, i) => {
          const hidden = i >= items.length;
          return (
            <figure key={`${it.key}-${i}`} className="home-example-figure" inert={hidden && !pointerCopies} aria-hidden={hidden || undefined}>
              {it.media(hidden)}
              <figcaption>
                <b>{it.title}</b>
                <span>{it.detail}</span>
                {it.watch && (
                  <Link className="showcase-visit" to="/reels/$slug" params={{ slug: it.watch }} tabIndex={hidden ? -1 : undefined}>
                    Watch{typeof it.title === "string" && <span className="sr-only"> {it.title}</span>} <ArrowRight size={13} strokeWidth={1.7} />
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
    {pauseControl && (
      <div className="home-example-controls home-section">
        <button type="button" className="home-example-pause" aria-pressed={paused} onClick={toggle}>
          {paused ? <Play size={14} strokeWidth={1.7} aria-hidden /> : <Pause size={14} strokeWidth={1.7} aria-hidden />}
          {paused ? "Play reels" : "Pause reels"}
        </button>
      </div>
    )}
    </>
  );
}
