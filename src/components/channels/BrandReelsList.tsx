import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { getMediaUrl } from "@/lib/stillframe/media";
import { KlaviyoSend } from "@/components/export/KlaviyoSend";
import { ShopifyPicker } from "./ShopifyPicker";
import { getBrandHome, type HomeFile, type HomeReel } from "@/lib/stillframe/brand-home.functions";
import { fileInfo } from "@/lib/reels/reel-page";
import { formatLabel } from "@/lib/channels/labels";
const ORIGIN: Record<HomeReel["origin"], string> = { own: "Your reel", staff: "Made by Gravity Pants", live: "On Aimanté" };

export function BrandReelsList({ shop, klaviyo }: { shop: string | null; klaviyo: boolean }) {
  const load = useServerFn(getBrandHome);
  const [home, setHome] = useState<Awaited<ReturnType<typeof getBrandHome>> | null>(null);
  useEffect(() => { void load({ data: { workspaceId: getWorkspaceId(), brandOnly: true } }).then(setHome).catch(() => toast.error("Couldn't load your brand reels.")); }, []);
  if (!home?.reels.length) return null;
  return <section className="mt-6 space-y-3"><h3 className="text-[17px] font-semibold">Brand reels</h3>{home.reels.map((r) => <ReelRow key={r.key} reel={r} shop={shop} klaviyo={klaviyo} onKlaviyo={() => undefined} />)}</section>;
}

function ReelRow({ reel, shop, klaviyo, onKlaviyo }: { reel: HomeReel; shop: string | null; klaviyo: boolean | null; onKlaviyo: () => void }) {
  const [poster, setPoster] = useState<string | null>(reel.posterUrl);
  const [target, setTarget] = useState<HomeFile | null>(null);
  useEffect(() => {
    if (reel.posterRef) void getMediaUrl(reel.posterRef).then(setPoster);
  }, [reel.posterRef]);
  const visible = reel.files.filter((f) => f.kind !== "other");
  return (
    <section className="flex gap-4 rounded-sm bg-card p-4 shadow-card">
      <div className="h-[96px] w-[72px] shrink-0 overflow-hidden rounded-sm bg-ap-panel">
        {poster ? <img src={poster} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : reel.previewUrl ? <video src={reel.previewUrl} muted playsInline preload="none" className="h-full w-full object-cover" /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Link to="/app/reel/$key" params={{ key: reel.key }} className="text-[15px] font-semibold hover:underline">{reel.title}</Link>
          <span className="text-[12px] text-secondary-text">{ORIGIN[reel.origin]}{reel.live && reel.origin === "own" ? " · On Aimanté" : ""}</span>
        </div>
        {visible.length === 0 ? (
          <p className="mt-1 text-[13px] text-secondary-text">No files to send yet.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {visible.map((f) => (
              <li key={f.name} className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span className="min-w-0 truncate">{fileInfo(f.name).ratio === "other" ? "Video" : formatLabel(fileInfo(f.name).ratio)} · {f.kind.toUpperCase()}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {f.kind === "gif" && f.source.type === "export" && <KlaviyoSend projectId={f.source.projectId} stamp={f.source.stamp} name={f.name} connected={klaviyo} onConnected={onKlaviyo} />}
                  {shop && <Button variant="ghost" size="sm" data-cta="brand-home-send-shopify" onClick={() => setTarget(f)}>
                    <ShoppingBag strokeWidth={1.7} /> Shopify
                  </Button>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {reel.origin !== "own" && visible.length > 0 && <p className="mt-1 text-[12px] text-secondary-text">Video only. For a GIF, ask us or make it from Reels.</p>}
      </div>
      {target && <ShopifyPicker file={target} onClose={() => setTarget(null)} />}
    </section>
  );
}

