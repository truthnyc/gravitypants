import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { getShopifyChannelStatus } from "@/lib/stillframe/brand-home.functions";
import { getKlaviyoStatus } from "@/lib/stillframe/klaviyo.functions";
import { startMetaConnect } from "@/lib/meta/meta.functions";
import { metaConnectIssue, metaConnectSearchSchema } from "@/lib/meta/meta";
import { MetaCard } from "@/components/meta/MetaCard";
import { GoogleAdsCard } from "@/components/channels/GoogleAdsCard";
import { googleAdsConnectIssue, googleAdsConnectSearchSchema } from "@/lib/google-ads/google-ads";
import { ShopifyChannel } from "@/components/channels/ShopifyConnectDialog";
import { KlaviyoChannel } from "@/components/channels/KlaviyoChannel";
import { ResultBanner } from "@/components/channels/ResultBanner";
import { toast } from "sonner";
import { TeamChannelsGate } from "@/components/channels/TeamChannelsGate";
import { CampaignMonitorChannel } from "@/components/channels/CampaignMonitorChannel";
import { getCampaignMonitorStatus } from "@/lib/campaign-monitor/channel.functions";
const shopQuery = () => queryOptions({ queryKey: ["channel-shopify", getWorkspaceId()], queryFn: () => getShopifyChannelStatus({ data: { workspaceId: getWorkspaceId() } }) });
const klaviyoQuery = () => queryOptions({ queryKey: ["channel-klaviyo", getWorkspaceId()], queryFn: () => getKlaviyoStatus({ data: { workspaceId: getWorkspaceId() } }) });
const campaignMonitorQuery = () => queryOptions({ queryKey: ["channel-campaign-monitor", getWorkspaceId()], queryFn: () => getCampaignMonitorStatus({ data: { workspaceId: getWorkspaceId() } }) });
export const Route = createFileRoute("/_authenticated/app/channels")({
  validateSearch: zodValidator(metaConnectSearchSchema.merge(googleAdsConnectSearchSchema).extend({ shopify: z.enum(["connected", "error", "expired"]).optional() })),
  head: () => ({ meta: [
    { title: "Channels — Gravity Pants" }, { name: "description", content: "Connect your Shopify store, Klaviyo, Campaign Monitor, Meta Ads and Google Ads accounts on the Team plan, and manage those connections." },
    { property: "og:title", content: "Channels — Gravity Pants" }, { property: "og:description", content: "Your Shopify, Klaviyo, Campaign Monitor, Meta Ads and Google Ads connections in one place, exclusively on Team." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(shopQuery()), context.queryClient.ensureQueryData(klaviyoQuery()), context.queryClient.ensureQueryData(campaignMonitorQuery())]); },
  component: () => <TeamChannelsGate><Channels /></TeamChannelsGate>,
  errorComponent: () => <main className="mx-auto max-w-[1280px] px-4 py-10" role="alert"><p>Couldn't load your channel connections. Reload the page to try again.</p></main>,
  notFoundComponent: () => <main className="mx-auto max-w-[1280px] px-4 py-10"><p>Channels not found.</p></main>,
});
function Channels() {
  const { meta, step, shopify, google, gstep } = Route.useSearch();
  const shop = useSuspenseQuery(shopQuery()), klaviyo = useSuspenseQuery(klaviyoQuery());
  const campaignMonitor = useSuspenseQuery(campaignMonitorQuery());
  const [, setMetaConnected] = useState(false), [busy, setBusy] = useState(false);
  const connect = useServerFn(startMetaConnect);
  // Counted once per return from Google, not on every later render of this page.
  useEffect(() => { if (google === "connected") window.__lovableEvents?.track?.("project.google_ads_connected", {}); }, [google]);
  const retry = async () => { setBusy(true); try { const r = await connect({ data: { workspaceId: getWorkspaceId(), origin: window.location.origin } }); if (r.ok) window.location.href = r.url; else toast.error(r.error); } catch { toast.error("Couldn't start. Try again."); } finally { setBusy(false); } };
  return <main className="mx-auto max-w-[1280px] px-4 md:px-6 pb-16 pt-6 sm:px-8 sm:pt-8">
    <h1 className="text-[22px] font-semibold">Channels</h1>
    <p className="mb-5 mt-1 text-[14px] text-secondary-text">Connect your store, email and ad accounts.</p>
    <div className="mb-5 space-y-3">
      {meta && <ResultBanner success={meta === "connected"} message={meta === "connected" ? "Meta Ads connected." : metaConnectIssue(meta, step)} step={step} onRetry={() => void retry()} busy={busy} />}
      {google && <ResultBanner success={google === "connected"} message={google === "connected" ? "Google Ads connected." : googleAdsConnectIssue(google, gstep)} />}
      {shopify && <ResultBanner success={shopify === "connected"} message={shopify === "connected" ? "Shopify store connected." : shopify === "expired" ? "Your Shopify sign-in expired. Connect your store again." : "Shopify didn't connect. Check your store address and try again."} onRetry={() => { document.getElementById("shopify-channel")?.scrollIntoView({ behavior: "smooth" }); document.querySelector<HTMLButtonElement>("#shopify-channel button")?.click(); }} />}
    </div>
    <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div id="shopify-channel"><ShopifyChannel shop={shop.data.shop} configured={shop.data.configured} loading={false} refresh={() => void shop.refetch()} /></div>
      <KlaviyoChannel connected={klaviyo.data.connected} accountName={klaviyo.data.connected ? klaviyo.data.accountName : null} loading={false} refresh={() => void klaviyo.refetch()} />
      <MetaCard onStatus={setMetaConnected} />
      <GoogleAdsCard />
      <CampaignMonitorChannel {...campaignMonitor.data} refresh={() => void campaignMonitor.refetch()} />
    </div>
    <p className="mt-6 text-[14px] text-secondary-text">To send a reel, open it from <Link to="/app/reels" className="text-link hover:underline">Reels</Link>.</p>
  </main>;
}
