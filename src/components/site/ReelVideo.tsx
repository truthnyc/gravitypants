import { useCallback, useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { optimizedPublicVideo } from "@/lib/site/public-media";

export type ReelVideoSource = {
  /** MP4 URL. */
  video: string;
  /** Optional WebM URL, offered first for browsers without H.264. */
  videoWebm?: string | undefined;
  /** Still frame shown before the video loads. */
  poster?: string | undefined;
  label: string;
};

/** Phones and tablets keep the native player; larger screens get the in-window overlay. */
function isHandheld() {
  if (typeof window === "undefined") return false;
  if (/iPad|iPhone|iPod|Android/i.test(navigator.userAgent)) return true;
  return window.matchMedia("(max-width: 767px)").matches;
}

/** The one reel playing because a visitor pointed at or tapped it. */
let chosen: HTMLVideoElement | null = null;

/**
 * A looping silent reel video that only downloads once it scrolls into view
 * (preload="none" plus an IntersectionObserver), pauses when it leaves the
 * viewport, and stays still for visitors who prefer reduced motion.
 * With playOnIntent it stays a still picture until the visitor points at it
 * (or taps it on a touch screen), and only one such reel plays at a time.
 */
export function ReelVideo({ video, videoWebm, preview, poster, label, className, onPlayingChange, onRatio, tabIndex, noFullscreen = false, playOnIntent = false }: ReelVideoSource & {
  /** Shows the still until the visitor points at or taps the reel; nothing downloads before that. */
  playOnIntent?: boolean;
  /** Small clip played in place; the full video still opens in the player. */
  preview?: string | undefined;
  className?: string;
  onPlayingChange?: (playing: boolean) => void;
  /** Called with the video's real width/height ratio once metadata loads. */
  onRatio?: (ratio: number) => void;
  tabIndex?: number;
  /** Set when the surrounding panel handles the click itself (play/pause in place). */
  noFullscreen?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [overlay, setOverlay] = useState(false);
  const [overlayAutoplay, setOverlayAutoplay] = useState(true);
  const previousFocus = useRef<HTMLElement | null>(null);
  // Whether this reel should be playing: always for reels that play in view, only on intent otherwise.
  const wanted = useRef(!playOnIntent);

  const start = useCallback(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const bounds = element.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= window.innerHeight || bounds.right <= 0 || bounds.left >= window.innerWidth) return;
    if (chosen && chosen !== element) chosen.dispatchEvent(new Event("reel:stop"));
    chosen = element;
    wanted.current = true;
    setActive(true);
    // Already loaded: play now. Otherwise the effect below plays it once the source is attached.
    if (element.currentSrc && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void element.play().catch(() => {});
  }, []);
  const stop = useCallback(() => {
    wanted.current = false;
    ref.current?.pause();
    if (chosen === ref.current) chosen = null;
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element || !playOnIntent) return;
    const enter = (event: PointerEvent) => { if (event.pointerType === "mouse") start(); };
    const leave = (event: PointerEvent) => { if (event.pointerType === "mouse") stop(); };
    element.addEventListener("pointerenter", enter);
    element.addEventListener("pointerleave", leave);
    element.addEventListener("reel:stop", stop);
    return () => {
      element.removeEventListener("pointerenter", enter);
      element.removeEventListener("pointerleave", leave);
      element.removeEventListener("reel:stop", stop);
      if (chosen === element) chosen = null;
    };
  }, [playOnIntent, start, stop]);

  const closeOverlay = useCallback(() => setOverlay(false), []);

  useEffect(() => {
    const element = ref.current;
    if (!element || noFullscreen) return;
    const openPlayer = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      element.muted = true;

      const iosVideo = element as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
      if (playOnIntent && isHandheld()) {
        // Touch screens have no pointer to rest on a reel: a tap plays it in place, another tap stops it.
        if (wanted.current) stop(); else start();
        return;
      }
      if (playOnIntent) stop();
      if (isHandheld()) {
        void element.play().catch(() => {});
        if (typeof iosVideo.webkitEnterFullscreen === "function") iosVideo.webkitEnterFullscreen();
        else if (typeof element.requestFullscreen === "function") void element.requestFullscreen().catch(() => {});
        return;
      }
      // Desktop: play inside the page, not across the whole screen.
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : element;
      setOverlayAutoplay(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      setOverlay(true);
    };
    element.addEventListener("click", openPlayer, true);
    return () => element.removeEventListener("click", openPlayer, true);
  }, [noFullscreen, playOnIntent, start, stop]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") { setActive(true); return; }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (playOnIntent) continue;
          setActive(true);
          // Resume playback when the reel scrolls back into view.
          if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !element.closest("[data-reels-paused]")) void element.play().catch(() => {});
        } else if (playOnIntent) stop();
        else element.pause();
      }
    // Start a little before the reel scrolls in, but never for reels waiting off to the side of a strip.
    }, { rootMargin: "120px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [playOnIntent, stop]);

  useEffect(() => {
    const element = ref.current;
    if (!element || !active) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (preference.matches) { element.pause(); element.currentTime = 0; }
      else if (wanted.current && (playOnIntent || !element.closest("[data-reels-paused]"))) void element.play().catch(() => {});
    };
    // Sources render only once active, so wait for the element to pick them up.
    element.muted = true;
    element.defaultMuted = true;
    element.load();
    sync();
    preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, [active, playOnIntent]);

  return <>
    <video
      ref={ref}
      className={className}
      poster={poster}
      loop
      muted
      playsInline
      preload="none"
      tabIndex={tabIndex ?? (noFullscreen ? -1 : 0)}
      role={noFullscreen ? undefined : "button"}
      aria-label={label}
      onKeyDown={(event) => { if (!noFullscreen && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); event.currentTarget.click(); } }}
      onPlay={() => onPlayingChange?.(true)}
      onPause={() => onPlayingChange?.(false)}
      onLoadedMetadata={(event) => {
        const el = event.currentTarget;
        if (el.videoWidth && el.videoHeight) onRatio?.(el.videoWidth / el.videoHeight);
      }}
    >
      {active && !preview && videoWebm && <source src={videoWebm} type="video/webm" />}
      {active && <source src={preview ?? optimizedPublicVideo(video)} type="video/mp4" />}
    </video>
    <DialogPrimitive.Root open={overlay} onOpenChange={setOverlay}>
      <DialogPrimitive.Portal>
      <DialogPrimitive.Content className="reel-overlay" aria-describedby={undefined} onClick={closeOverlay}
        onCloseAutoFocus={(event) => { event.preventDefault(); if (previousFocus.current?.isConnected) previousFocus.current.focus({ preventScroll: true }); }}>
        <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
        <DialogPrimitive.Close asChild><button type="button" className="reel-overlay-close" aria-label="Close video">
          <X size={22} strokeWidth={1.7} />
        </button></DialogPrimitive.Close>
        <video
          className="reel-overlay-video"
          poster={poster}
          autoPlay={overlayAutoplay}
          loop
          controls
          playsInline
          onClick={event => event.stopPropagation()}
        >
          {videoWebm && <source src={videoWebm} type="video/webm" />}
          <source src={optimizedPublicVideo(video)} type="video/mp4" />
        </video>
      </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  </>;
}
