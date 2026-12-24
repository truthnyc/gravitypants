import { useRef, useState, type CSSProperties } from "react";
import { FORMAT_LABEL, type ReelFormat } from "@/lib/site/reels";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReelVideo } from "@/components/site/ReelVideo";
import videoAsset from "@/assets/site/example-of-the-week.mp4.asset.json";
import webmAsset from "@/assets/site/example-of-the-week.webm.asset.json";
import posterAsset from "@/assets/site/example-of-the-week-poster.webp.asset.json";

export function FeaturedAdVideo({ controls = false, video = videoAsset.url, videoWebm, preview, poster = posterAsset.url, label = "Purl Soho Japanese Denim Cotton video ad", format = "916", tapToggle = false }: { tapToggle?: boolean; controls?: boolean; video?: string; videoWebm?: string | undefined; preview?: string | undefined; poster?: string | undefined; label?: string; format?: ReelFormat }) {
  const [playing, setPlaying] = useState(false);
  const [measured, setMeasured] = useState<{ video: string; ratio: number } | null>(null);
  const [width = 9, height = 16] = FORMAT_LABEL[format].split(":").map(Number);
  const ratio = measured?.video === video ? measured.ratio : width / height;
  // The bundled WebM only belongs with the bundled MP4; a chosen reel without its own WebM plays its MP4.
  const webm = videoWebm ?? (video === videoAsset.url ? webmAsset.url : undefined);
  const phoneRef = useRef<HTMLDivElement>(null);

  const toggle = () => {
    const element = phoneRef.current?.querySelector("video");
    if (!element) return;
    element.muted = true;
    if (element.paused) void element.play().catch(() => setPlaying(false));
    else element.pause();
  };

  return <div ref={phoneRef} className={`site-phone site-phone-large featured-ad-phone featured-ad-${format}`} style={{ "--featured-ratio": ratio } as CSSProperties}>
    <div className="site-phone-screen" style={tapToggle ? { cursor: "pointer" } : undefined} onClick={tapToggle ? event => { event.preventDefault(); event.stopPropagation(); toggle(); } : undefined}>
      <ReelVideo
         video={video}
         videoWebm={webm}
         preview={preview}
         poster={poster}
         label={label}
        noFullscreen={tapToggle || controls}
        onRatio={(ratio) => setMeasured({ video, ratio })}
        onPlayingChange={setPlaying}
      />

      {controls && <Button type="button" variant="siteSecondary" size="icon" className="featured-ad-control" aria-label={playing ? "Pause featured ad" : "Play featured ad"} onClick={toggle}>
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </Button>}
    </div>
  </div>;
}
