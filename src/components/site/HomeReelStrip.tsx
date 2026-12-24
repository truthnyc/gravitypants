import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";

type StripItem = { key: string; title: string; brand: string; detail: string; slug: string; media: ReactNode };

/** Stationary homepage examples; native touch scrolling, no timer or duplicated cards. */
export function HomeReelStrip({ items }: { items: StripItem[] }) {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: items.length <= 1 });
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const sync = () => setEdges({ start: element.scrollLeft <= 1, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1 });
    sync();
    element.addEventListener("scroll", sync, { passive: true });
    const resize = new ResizeObserver(sync);
    resize.observe(element);
    return () => { element.removeEventListener("scroll", sync); resize.disconnect(); };
  }, [items.length]);
  const move = (direction: number) => {
    const element = viewport.current;
    if (!element) return;
    element.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  return <div className="home-strip" role="region" aria-label="Example reels made with Gravity Pants">
    <div className="home-strip-controls home-section">
      <button type="button" aria-label="Previous example reels" aria-controls={id} disabled={edges.start} onClick={() => move(-1)}><ArrowLeft size={20} strokeWidth={1.7} /></button>
      <button type="button" aria-label="Next example reels" aria-controls={id} disabled={edges.end} onClick={() => move(1)}><ArrowRight size={20} strokeWidth={1.7} /></button>
    </div>
    <div id={id} ref={viewport} className="home-strip-viewport">
      <ul className="home-strip-track">
        {items.map((item) => <li key={item.key} className="home-strip-card">
          <Link to="/reels/$slug" params={{ slug: item.slug }} className="home-strip-link" aria-label={`Watch ${item.title} reel for ${item.brand}`} draggable={false}>
            {item.media}
            <div className="home-strip-caption">
              <b>{item.title}</b>
              <span className="nums">{item.detail}</span>
              <span className="home-strip-watch">Watch <ArrowRight size={14} strokeWidth={1.7} aria-hidden /></span>
            </div>
          </Link>
        </li>)}
      </ul>
    </div>
  </div>;
}