import { useEffect, useState } from "react";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { getMediaUrl } from "@/lib/stillframe/media";
import { getKlaviyoStatus } from "@/lib/stillframe/klaviyo.functions";
import { KlaviyoSend } from "@/components/export/KlaviyoSend";
import { ShopifyPicker } from "@/components/channels/ShopifyPicker";
import { metaConnectSearchSchema } from "@/lib/meta/meta";
import { getBrandHome, type HomeFile, type HomeReel } from "@/lib/stillframe/brand-home.functions";

export const Route = createFileRoute("/_authenticated/app/brand-home")({
  validateSearch: z.object({ shopify: z.enum(["connected", "error", "expired"]).optional() }).extend(metaConnectSearchSchema.shape),
  beforeLoad: ({ search }) => { if (search.meta || search.shopify) throw redirect({ to: "/app/channels", search }); },
  head: () => ({
    meta: [
      { title: "Brand home — Gravity Pants" },
      { name: "description", content: "All your reels in one place. Send GIFs to Klaviyo and reels to your Shopify product pages." },
      { property: "og:title", content: "Brand home — Gravity Pants" },
      { property: "og:description", content: "Your reels, Klaviyo and Shopify in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BrandHome,
});

const ORIGIN: Record<HomeReel["origin"], string> = { own: "Your ad", staff: "Made by Gravity Pants", live: "On Aimanté" };

function BrandHome() {
  const { shopify, meta, step } = Route.useSearch();
  const load = useServerFn(getBrandHome);
  const klaviyoStatus = useServerFn(getKlaviyoStatus);
  const [home, setHome] = useState<Awaited<ReturnType<typeof getBrandHome>> | null>(null);
  const [klaviyo, setKlaviyo] = useState<boolean | null>(null);
  const refresh = () => load({ data: { workspaceId: getWorkspaceId() } }).then(setHome).catch(() => toast.error("Couldn't load your reels. Try again."));
  const refreshKlaviyo = () => klaviyoStatus({ data: { workspaceId: getWorkspaceId() } }).then((r) => setKlaviyo(r.connected)).catch(() => setKlaviyo(false));

  useEffect(() => {
    void refresh();
    void refreshKlaviyo();
    if (shopify === "connected") toast.success("Shopify store connected");
    if (shopify === "error") toast.error("Shopify didn't connect. Try again.");
    if (shopify === "expired") toast.error("That took too long. Connect Shopify again.");
    if (meta === "connected") toast.success("Meta Ads connected");
    if (meta === "error") toast.error("Meta didn't connect. Try again.");
    if (meta === "expired") toast.error("That took too long. Connect Meta again.");
  }, []);

  return (
    <main className="mx-auto max-w-[960px] space-y-5 px-4 pb-16 pt-6 sm:px-8 sm:pt-8">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Brand home</h1>
        <p className="mt-1 text-[14px] text-secondary-text">All your reels in one place. Send GIFs to Klaviyo and reels to your Shopify product pages.</p>
      </div>

      <Button asChild variant="outline"><Link to="/app/channels">Manage channels</Link></Button>

      {home === null ? (
        <p className="text-[13px] text-secondary-text">Loading your reels…</p>
      ) : home.reels.length === 0 ? (
        <section className="rounded-sm bg-card p-10 text-center shadow-card">
          <h2 className="text-[17px] font-semibold">No reels yet</h2>
          <p className="mt-1 text-[13px] text-secondary-text">Export an ad and it shows up here. Reels we make for your brand appear here too.</p>
          <Button asChild className="mt-4"><Link to="/app/ads">Go to Your Ads</Link></Button>
        </section>
      ) : (
        <div className="space-y-3">
          {home.reels.map((r) => (
            <ReelRow key={r.key} reel={r} shop={home.shop} klaviyo={klaviyo} onKlaviyo={() => void refreshKlaviyo()} />
          ))}
        </div>
      )}
    </main>
  );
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
                <span className="min-w-0 truncate">{f.name}</span>
                <span className="flex shrink-0 items-center gap-1">
                  {f.kind === "gif" && f.source.type === "export" && <KlaviyoSend projectId={f.source.projectId} stamp={f.source.stamp} name={f.name} connected={klaviyo} onConnected={onKlaviyo} />}
                  <Button variant="ghost" size="sm" data-cta="brand-home-send-shopify" disabled={!shop} title={shop ? undefined : "Connect your Shopify store first"} onClick={() => setTarget(f)}>
                    <ShoppingBag strokeWidth={1.7} /> Shopify
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {reel.origin !== "own" && visible.length > 0 && <p className="mt-1 text-[12px] text-secondary-text">Video only. For a GIF, ask us or make it from Your Ads.</p>}
      </div>
      {target && <ShopifyPicker file={target} onClose={() => setTarget(null)} />}
    </section>
  );
}

